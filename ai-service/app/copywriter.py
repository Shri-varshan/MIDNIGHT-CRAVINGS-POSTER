import os
import json
import requests
from .schemas import CopySuggestRequest, CopySuggestResponse


def generate_promotional_copy(req: CopySuggestRequest) -> CopySuggestResponse:
    """
    Generates promotional copy options using a configured LLM provider (OpenAI or Gemini).
    Explicitly instructs the model not to invent prices, discounts, or restaurant facts.
    Raises RuntimeError if no LLM provider key is configured.
    """
    openai_key = os.getenv("OPENAI_API_KEY")
    gemini_key = os.getenv("GEMINI_API_KEY")

    if not openai_key and not gemini_key:
        raise RuntimeError(
            "No AI copywriting provider configured. Set OPENAI_API_KEY or GEMINI_API_KEY in environment variables."
        )

    facts = {
        "restaurant": "Midnight Cravings",
        "dish_name": req.dish_name or req.seed_text,
        "price": req.price,
        "discount": req.discount,
        "category": req.category,
        "promotion_type": req.promotion_type,
        "tone": req.tone,
        "target_audience": req.target_audience,
    }

    prompt = (
        "You are a restaurant marketing copywriter for Midnight Cravings. "
        "Generate concise, high-converting promotional poster copy grounded strictly in these provided facts:\n"
        f"{json.dumps(facts)}\n"
        "STRICT RULES: Do NOT invent prices, discount percentages, delivery guarantees, or restaurant facts not present above. "
        "If price or discount is empty, do not fabricate numbers.\n"
        "Return JSON with exact keys: headlines (3 items), slogans (3 items), descriptions (3 items), "
        "discount_messages (3 items), ctas (3 items), captions (2 items)."
    )

    if openai_key:
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        resp = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {openai_key}"},
            json={
                "model": model,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=30.0,
        )
        resp.raise_for_status()
        parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
        return CopySuggestResponse(
            provider=f"openai:{model}",
            headlines=parsed.get("headlines", []),
            slogans=parsed.get("slogans", []),
            descriptions=parsed.get("descriptions", []),
            discount_messages=parsed.get("discount_messages", []),
            ctas=parsed.get("ctas", []),
            captions=parsed.get("captions", []),
        )

    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    resp = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        headers={"x-goog-api-key": gemini_key or ""},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        },
        timeout=30.0,
    )
    resp.raise_for_status()
    parsed = json.loads(resp.json()["candidates"][0]["content"]["parts"][0]["text"])
    return CopySuggestResponse(
        provider=f"gemini:{model}",
        headlines=parsed.get("headlines", []),
        slogans=parsed.get("slogans", []),
        descriptions=parsed.get("descriptions", []),
        discount_messages=parsed.get("discount_messages", []),
        ctas=parsed.get("ctas", []),
        captions=parsed.get("captions", []),
    )
