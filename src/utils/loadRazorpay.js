let loadingPromise = null;

export function loadRazorpayCheckoutScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay is only available in the browser."));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (loadingPromise) return loadingPromise;

  loadingPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "1";
    const fail = () => {
      script.remove();
      loadingPromise = null;
      reject(new Error("Failed to load Razorpay."));
    };
    script.onload = () => {
      if (!window.Razorpay) {
        fail();
        return;
      }
      loadingPromise = null;
      resolve(window.Razorpay);
    };
    script.onerror = fail;
    document.body.appendChild(script);
  });
  return loadingPromise;
}

/**
 * Call right before opening Razorpay. Razorpay snapshots the page's scroll state on open
 * and puts that snapshot back on close, so any lock left by our own modal must be released
 * first. Returns a cleanup that undoes anything Razorpay leaves behind after closing.
 */
export function preparePageForRazorpay() {
  const { body, documentElement: html } = document;
  if (body.style.overflow === "hidden") body.style.overflow = "";
  if (html.style.overflow === "hidden") html.style.overflow = "";

  const bodyOverflow = body.style.overflow;
  const htmlOverflow = html.style.overflow;
  const wasInert = new Set(
    Array.from(body.children).filter((el) => el.hasAttribute("inert"))
  );

  return () => {
    body.style.overflow = bodyOverflow;
    html.style.overflow = htmlOverflow;
    Array.from(body.children).forEach((el) => {
      if (!wasInert.has(el)) el.removeAttribute("inert");
    });
  };
}
