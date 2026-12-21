// English FAQ, shown on the home page and sent to Google as structured data.
export const FAQ_EN: [string, string][] = [
      ["What is an AI humanizer?", "A tool that rewrites text from ChatGPT, Claude, Gemini or other AI tools so it reads like a person wrote it: varied sentence lengths, natural word choices and less stiff phrasing. The Human Text does this with its own model and keeps your meaning, names and numbers."],
      ["Is The Human Text free?", "Yes. You can humanize text for free without an account, and you get more free words when you sign in with Google. The trial and Pro plan are for people who need more words."],
      ["Will the result pass AI detectors?", "No tool can honestly promise that. Detectors often disagree with each other and change over time. We test every new version of our model against public detectors and only release versions that score better than the last, but we don't guarantee any detector's result."],
      ["Is my text stored?", "No. We keep a count of words used for billing, never the text itself. Your text goes only to our own model and is not used for training."],
      ["What languages work?", "English is fully supported. Arabic is in beta: switch the site to Arabic to use it."],
      ["Does it change my facts?", "It's trained to keep every name, number and citation. After each rewrite we check those against your original and flag anything that looks different, so you can fix it."],
      ["Can I cancel?", "Yes, anytime from Manage or cancel. The trial is a one-time $1.99; if you don't cancel within 3 days it becomes Pro at $9.99 a month."],
];
