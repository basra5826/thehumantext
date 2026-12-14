"use node";

import Stripe from "stripe";
import { ConvexError, v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  return new Stripe(key);
}

// Start checkout: $1.99 trial for 3 days, then $9.99/month
export const createCheckout = action({
  args: {},
  handler: async (ctx): Promise<string> => {
    const info = await ctx.runQuery(internal.stripeDb.myBillingInfo, {});
    if (!info) throw new ConvexError("Please log in first");
    if (info.banned) throw new ConvexError("Account not available");
    if (info.plan !== "free") throw new ConvexError("You already have a subscription");

    const s = stripe();
    let customerId = info.stripeCustomerId;
    if (!customerId) {
      const c = await s.customers.create({
        email: info.email ?? undefined,
        metadata: { userId: info.userId },
      });
      customerId = c.id;
      await ctx.runMutation(internal.stripeDb.setCustomerId, {
        accountId: info.accountId,
        customerId,
      });
    }

    const monthly = process.env.STRIPE_PRICE_MONTHLY!;
    const trialFee = process.env.STRIPE_PRICE_TRIAL_FEE!;
    const site = process.env.SITE_URL!;
    const withTrial = !info.hadTrial; // one trial per account

    const session = await s.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: info.userId,
      line_items: withTrial
        ? [
            { price: monthly, quantity: 1 },
            { price: trialFee, quantity: 1 },
          ]
        : [{ price: monthly, quantity: 1 }],
      subscription_data: withTrial
        ? { trial_period_days: 3, metadata: { userId: info.userId } }
        : { metadata: { userId: info.userId } },
      success_url: `${site}/?checkout=success`,
      cancel_url: `${site}/?checkout=cancel`,
    });
    if (!session.url) throw new Error("No checkout URL");
    return session.url;
  },
});

// "Manage / cancel subscription" page from Stripe
export const createPortal = action({
  args: {},
  handler: async (ctx): Promise<string> => {
    const info = await ctx.runQuery(internal.stripeDb.myBillingInfo, {});
    if (!info || !info.stripeCustomerId) throw new ConvexError("No subscription found");
    const session = await stripe().billingPortal.sessions.create({
      customer: info.stripeCustomerId,
      return_url: process.env.SITE_URL!,
    });
    return session.url;
  },
});

// Called by the webhook. Verifies Stripe's signature so payments can't be faked.
export const fulfill = internalAction({
  args: { signature: v.string(), payload: v.string() },
  handler: async (ctx, { signature, payload }): Promise<boolean> => {
    const s = stripe();
    let event: Stripe.Event;
    try {
      event = s.webhooks.constructEvent(payload, signature, process.env.STRIPE_WEBHOOK_SECRET!);
    } catch (e) {
      console.error("Bad Stripe signature:", e instanceof Error ? e.message : e);
      return false;
    }

    const done = await ctx.runQuery(internal.stripeDb.isProcessed, { eventId: event.id });
    if (done) return true;

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (
          session.mode === "subscription" &&
          session.client_reference_id &&
          typeof session.customer === "string" &&
          typeof session.subscription === "string"
        ) {
          const sub = await s.subscriptions.retrieve(session.subscription);
          await ctx.runMutation(internal.stripeDb.activateFromCheckout, {
            userId: session.client_reference_id,
            customerId: session.customer,
            subscriptionId: session.subscription,
            trial: sub.status === "trialing",
          });
        }
        break;
      }
      case "invoice.paid": {
        const inv = event.data.object as Stripe.Invoice;
        if (
          (inv.billing_reason === "subscription_cycle" || inv.billing_reason === "subscription_update") &&
          inv.amount_paid > 0 &&
          typeof inv.customer === "string"
        ) {
          await ctx.runMutation(internal.stripeDb.renewPro, { customerId: inv.customer });
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        if (typeof sub.customer === "string") {
          await ctx.runMutation(internal.stripeDb.setSubscriptionStatus, {
            customerId: sub.customer,
            status: event.type === "customer.subscription.deleted" ? "canceled" : sub.status,
          });
        }
        break;
      }
    }

    await ctx.runMutation(internal.stripeDb.markProcessed, { eventId: event.id });
    return true;
  },
});

// Trial users: end the trial now, charge $9.99, get 20,000 words right away
export const upgradeNow = action({
  args: {},
  handler: async (ctx): Promise<boolean> => {
    const info = await ctx.runQuery(internal.stripeDb.myBillingInfo, {});
    if (!info) throw new ConvexError("Please log in first");
    if (info.plan !== "trial" || !info.subscriptionId) {
      throw new ConvexError("Upgrade is only available during the trial");
    }
    try {
      await stripe().subscriptions.update(info.subscriptionId, {
        trial_end: "now",
        proration_behavior: "none",
        payment_behavior: "error_if_incomplete",
      });
    } catch (e) {
      console.error("upgradeNow failed:", e instanceof Error ? e.message : e);
      throw new ConvexError("Payment failed. Please update your card in Manage subscription.");
    }
    if (info.stripeCustomerId) {
      await ctx.runMutation(internal.stripeDb.renewPro, { customerId: info.stripeCustomerId });
    }
    return true;
  },
});
