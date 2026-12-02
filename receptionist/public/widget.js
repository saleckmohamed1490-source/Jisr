/*
 * AI Receptionist chat bubble. The restaurant pastes ONE line on its website:
 *   <script src="https://YOUR-APP/widget.js" data-restaurant="saleck-grill" async></script>
 * It adds a round button; clicking it opens the chat inside an iframe, so the
 * restaurant's site and our chat never touch each other's styles or code.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var slug = script.getAttribute("data-restaurant");
  if (!slug) return console.error("[AI Receptionist] Missing data-restaurant on the script tag.");
  var origin = new URL(script.src).origin;

  var frame = document.createElement("iframe");
  frame.src = origin + "/chat/" + encodeURIComponent(slug);
  frame.title = "Chat with us";
  frame.style.cssText =
    "position:fixed;bottom:88px;right:20px;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);" +
    "border:0;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.25);z-index:2147483646;display:none;background:#fff";

  var btn = document.createElement("button");
  btn.setAttribute("aria-label", "Open chat");
  btn.innerHTML =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  btn.style.cssText =
    "position:fixed;bottom:20px;right:20px;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;" +
    "background:linear-gradient(135deg,#4f46e5,#7c3aed);box-shadow:0 6px 20px rgba(79,70,229,.45);z-index:2147483647;" +
    "display:flex;align-items:center;justify-content:center";

  btn.onclick = function () {
    var open = frame.style.display === "none";
    frame.style.display = open ? "block" : "none";
    btn.setAttribute("aria-label", open ? "Close chat" : "Open chat");
  };

  document.body.appendChild(frame);
  document.body.appendChild(btn);
})();
