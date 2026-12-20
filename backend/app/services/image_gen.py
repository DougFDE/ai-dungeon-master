import os
import time

from openai import APIConnectionError, APITimeoutError, OpenAI, RateLimitError

IMAGE_MODEL = os.getenv("OPENAI_IMAGE_MODEL", "gpt-image-1")
IMAGE_TIMEOUT_SECONDS = float(os.getenv("OPENAI_IMAGE_TIMEOUT_SECONDS", "180"))
IMAGE_MAX_RETRIES = int(os.getenv("OPENAI_IMAGE_MAX_RETRIES", "2"))


def _client() -> OpenAI:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not set in backend/.env")
    return OpenAI(api_key=api_key, timeout=IMAGE_TIMEOUT_SECONDS, max_retries=0)



def _generate_once(scene_prompt: str, size: str) -> str:
    response = _client().images.generate(
        model=IMAGE_MODEL,
        prompt=scene_prompt,
        size=size,
    )
    b64_data = response.data[0].b64_json
    if not b64_data:
        raise RuntimeError("Image API returned no image data.")
    return b64_data



# Generate a scene image as base64, retrying with exponential backoff on timeouts and shrinking to 512x512 on the final attempt to maximize success odds.
def generate_scene_image_b64(scene_prompt: str) -> str:
    last_err: Exception | None = None
    for attempt in range(IMAGE_MAX_RETRIES + 1):
        size = "1024x1024"
        if attempt == IMAGE_MAX_RETRIES and IMAGE_MAX_RETRIES > 0:
            size = "512x512"
        try:
            return _generate_once(scene_prompt, size)
        except (APITimeoutError, APIConnectionError) as err:
            last_err = err
            if attempt < IMAGE_MAX_RETRIES:
                time.sleep(2**attempt)
                continue
            raise RuntimeError(
                f"Image generation timed out after retries (last size: {size}). Try again or reduce prompt complexity."
            ) from err
        except RateLimitError as err:
            raise RuntimeError("Image generation rate-limited/quota-limited. Check billing/limits.") from err
        except Exception as err:
            raise RuntimeError(f"Image generation failed: {type(err).__name__}: {err}") from err
    raise RuntimeError(f"Image generation failed: {last_err}")



# Wrap raw base64 PNG data in a data URL the browser can render directly.
def b64_to_data_url(b64_data: str) -> str:
    return f"data:image/png;base64,{b64_data}"
