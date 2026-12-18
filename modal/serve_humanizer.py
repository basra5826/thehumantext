"""Serve The Human Text's own humanizer model on Modal (GPU, pay-per-second).

The model is the private Hugging Face repo trained by the Colab notebook
(AAYHtech/humanizer). It's served by vLLM with an OpenAI-compatible API,
protected by an API key, and scales to zero when nobody is using it.

One-time setup (on your Mac, in this repo folder):
    pip install modal
    modal setup                     # log in to Modal
    modal secret create thehumantext \
        HF_TOKEN=hf_xxx \
        HUMANIZER_API_KEY=<any long random password>

Deploy (and after every new model version):
    modal deploy modal/serve_humanizer.py
Keep one GPU always ready (no waiting for users, costs more):
    MIN_CONTAINERS=1 modal deploy modal/serve_humanizer.py

Modal prints a URL like https://<you>--thehumantext-humanizer-serve.modal.run
Put it in Convex:  npx convex env set MODAL_HUMANIZER_URL <that URL>
                   npx convex env set MODAL_HUMANIZER_KEY <same HUMANIZER_API_KEY>
"""
import os
import subprocess

import modal

MODEL = "AAYHtech/humanizer"
MODEL_REVISION = os.environ.get("MODEL_REVISION", "main")   # or a tag like "v3"
# First choice L4 (cheapest, 24 GB). If Modal has none free, it uses the next one
# instead of making users wait in a queue. All three fit the 7B model.
GPU = ["L4", "A10G", "L40S"]
# 0 = scale to zero when idle (cheapest; the first request after a quiet period waits
# for the GPU to start). 1 = always one GPU ready (fast for every user; you pay 24/7).
MIN_CONTAINERS = int(os.environ.get("MIN_CONTAINERS", "0"))
MAX_MODEL_LEN = 4096

image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("vllm", "huggingface_hub[hf_transfer]")
    .env({"HF_HUB_ENABLE_HF_TRANSFER": "1"})
)

# Cache model weights between cold starts (faster startup, no re-download)
hf_cache = modal.Volume.from_name("humanizer-hf-cache", create_if_missing=True)
vllm_cache = modal.Volume.from_name("humanizer-vllm-cache", create_if_missing=True)

app = modal.App("thehumantext-humanizer")


@app.function(
    image=image,
    gpu=GPU,
    timeout=30 * 60,
    scaledown_window=10 * 60,         # stay warm 10 min after the last request
    min_containers=MIN_CONTAINERS,
    secrets=[modal.Secret.from_name("thehumantext")],
    volumes={"/root/.cache/huggingface": hf_cache, "/root/.cache/vllm": vllm_cache},
)
@modal.concurrent(max_inputs=32)      # one GPU handles many requests at once
@modal.web_server(port=8000, startup_timeout=15 * 60)
def serve():
    cmd = [
        "vllm", "serve", MODEL,
        "--revision", MODEL_REVISION,
        "--served-model-name", "humanizer",
        "--host", "0.0.0.0", "--port", "8000",
        "--max-model-len", str(MAX_MODEL_LEN),
        "--gpu-memory-utilization", "0.90",
        "--api-key", os.environ["HUMANIZER_API_KEY"],
    ]
    subprocess.Popen(cmd)   # HF_TOKEN from the secret lets vLLM read the private repo


@app.local_entrypoint()
def test(text: str = "Furthermore, it is important to note that artificial intelligence has significantly transformed numerous industries."):
    """Quick check after deploy:  modal run modal/serve_humanizer.py --text "..." """
    import json
    import urllib.request

    url = serve.get_web_url() + "/v1/chat/completions"
    body = {
        "model": "humanizer",
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": text},
        ],
        "temperature": 0.7,
        "max_tokens": 600,
    }
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {os.environ.get('HUMANIZER_API_KEY', '')}",
    })
    print("Calling", url, "(first call can take a few minutes while the GPU starts)...")
    with urllib.request.urlopen(req, timeout=900) as r:
        print(json.loads(r.read())["choices"][0]["message"]["content"])


# Must match the system prompt used in training (Colab notebook, Step 4)
SYSTEM_PROMPT = ("Rewrite the user's text so it reads like natural human writing. "
                 "Keep the exact meaning, every fact, name, number and citation. "
                 "Return only the rewritten text.")
