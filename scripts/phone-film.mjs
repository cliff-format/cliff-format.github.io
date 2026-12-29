// Injected into the local preview only. Keep the sampling loop free of layout reads.
export function measurePlayback(endpoint) {
  const film = document.querySelector("[data-film]");
  const audio = film.querySelector("audio");
  const round = value => Math.round(value * 10) / 10;
  const zh = document.documentElement.lang.startsWith("zh");
  let notice, downloadUrl;

  function start() {
    notice?.remove();
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    const frames = [], tasks = [], events = [];
    const info = {
      browser: navigator.userAgent.match(/(?:EdgA?|Chrome|Firefox|Version)\/[\d.]+/g),
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
      nativeSize: film.hasAttribute("data-native-size"),
      refraction: document.documentElement.hasAttribute("data-refraction"),
    };
    const listeners = new AbortController();
    const { signal } = listeners;
    let clock, previous, request;
    function mark(name) {
      events.push([round(performance.now()), name, round(Number(clock?.currentTime ?? 0))]);
    }
    const pause = new MutationObserver(() => {
      previous = undefined;
      mark(film.hasAttribute("data-paused") ? "paused" : "resumed");
    });
    pause.observe(film, { attributes: true, attributeFilter: ["data-paused"] });
    document.addEventListener("visibilitychange", () => {
      previous = undefined;
      mark(document.visibilityState);
    }, { signal });
    for (const name of ["playing", "waiting", "stalled", "pause", "error"]) {
      audio.addEventListener(name, () => mark(name), { signal });
    }
    let observer;
    if (window.PerformanceObserver?.supportedEntryTypes.includes("longtask")) {
      observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) tasks.push([round(entry.startTime), round(entry.duration)]);
      });
      observer.observe({ type: "longtask" });
    }
    function tick(stamp) {
      clock ??= film.getAnimations().find(animation => animation.id === "film-clock");
      const time = Number(clock?.currentTime);
      if (time > 0 && clock.playState === "running" && !document.hidden) {
        // Record a zero gap when resuming so a pause never counts as a slow frame.
        const gap = previous === undefined ? (frames.length ? 0 : time) : stamp - previous;
        frames.push([round(time), round(stamp), round(gap)]);
        previous = stamp;
      } else previous = undefined;
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    film.addEventListener("close", async () => {
      cancelAnimationFrame(request);
      listeners.abort();
      observer?.disconnect();
      pause.disconnect();
      const message = document.createElement("div");
      notice = message;
      message.setAttribute("role", "status");
      message.style.cssText = "position:fixed;bottom:12vh;inset-inline:5%;z-index:2147483647;padding:16px;background:#152927;color:white;border-radius:16px;text-align:center";
      document.body.append(message);
      if (!frames.length) {
        message.textContent = zh ? "未采集到帧，请重新播放。" : "No frames captured. Replay the film.";
        return;
      }
      const body = JSON.stringify({ info, frames, tasks, events, columns: ["filmMs", "timestampMs", "gapMs"] });
      message.textContent = zh ? "正在回传…" : "Sending…";
      try {
        const result = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, body,
          signal: AbortSignal.timeout(10000),
        });
        if (!result.ok) throw Error(String(result.status));
        message.textContent = zh ? `已回传 ${frames.length} 条采样` : `Sent ${frames.length} samples`;
        setTimeout(() => message.remove(), 5000);
      } catch {
        const download = document.createElement("a");
        downloadUrl = URL.createObjectURL(new Blob([body], { type: "application/json" }));
        download.href = downloadUrl;
        download.download = "phone-film.json";
        download.textContent = zh ? "回传失败，点此保存日志" : "Upload failed. Save the report.";
        download.style.color = "white";
        message.replaceChildren(download);
      }
    }, { once: true });
  }
  // The player can open before the script loads, after a language choice or on replay.
  new MutationObserver(() => { if (film.open) start(); })
    .observe(film, { attributes: true, attributeFilter: ["open"] });
  if (film.open) start();
}
