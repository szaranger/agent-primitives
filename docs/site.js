const CACHE_CELLS = 32;

function copyText(value, button) {
  const original = button.textContent;
  const restore = (label) => {
    button.textContent = label;
    window.setTimeout(() => {
      button.textContent = original;
    }, 1400);
  };

  const fallback = () => {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    restore(ok ? "Copied" : "Copy failed");
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(value).then(() => restore("Copied")).catch(fallback);
    return;
  }

  fallback();
}

function setupCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => {
      const selector = button.getAttribute("data-copy");
      const source = selector ? document.querySelector(selector) : null;
      const value = source?.innerText?.trim() ?? "";
      if (value) copyText(value, button);
    });
  });
}

function setupNav() {
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav]");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

function paintGrid(grid, count) {
  grid.querySelectorAll(".cell").forEach((cell, index) => {
    cell.classList.toggle("is-live", index < count);
  });
}

function setupReveal() {
  const items = Array.from(document.querySelectorAll("[data-reveal]"));
  if (items.length === 0) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  items.forEach((item) => observer.observe(item));
}

function setupHandoff() {
  const source = document.querySelector("[data-cache-source]");
  const dest = document.querySelector("[data-cache-dest]");
  const replay = document.querySelector("[data-handoff-replay]");
  const status = document.querySelector("[data-handoff-status]");
  const signal = document.querySelector("[data-bus-signal]");
  const track = signal ? signal.parentElement : null;
  if (!source || !dest || !replay || !status) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = 0;

  const fill = (grid) => {
    grid.innerHTML = Array.from({ length: CACHE_CELLS }, (_, index) => {
      const tone = index % 5 === 0 || index % 7 === 0 ? "amber" : "violet";
      return `<span class="cell ${tone}"></span>`;
    }).join("");
  };

  fill(source);
  fill(dest);

  const stop = () => {
    window.clearTimeout(timer);
    timer = 0;
  };

  const setSignal = (progress, active) => {
    if (!signal || !track) return;
    const width = track.clientWidth;
    const x = Math.max(0, Math.min(width, width * progress));
    signal.style.transform = `translateX(${x}px) scale(${active ? 1 : 0.7})`;
    signal.classList.toggle("is-active", Boolean(active));
  };

  const resetSignal = () => {
    setSignal(0, false);
  };

  const showComplete = () => {
    paintGrid(source, CACHE_CELLS);
    paintGrid(dest, CACHE_CELLS);
    setSignal(1, true);
    status.textContent = "planner-1 now holds the same hidden-state slice. No decode. No re-encode.";
    replay.textContent = "Replay handoff";
  };

  const play = () => {
    stop();
    paintGrid(source, 0);
    paintGrid(dest, 0);
    resetSignal();
    status.textContent = "reasoner-1 writes a KV-cache slice...";
    replay.textContent = "Handing off...";

    let step = 0;
    const totalSteps = CACHE_CELLS + 14 + CACHE_CELLS; // fill source + travel + fill dest
    const travelSteps = 14;

    const tick = () => {
      step += 1;

      if (step <= CACHE_CELLS) {
        paintGrid(source, step);
        status.textContent = `reasoner-1 writes a KV-cache slice... (${step}/${CACHE_CELLS})`;
        timer = window.setTimeout(tick, 26);
        return;
      }

      const travel = step - CACHE_CELLS;
      if (travel <= travelSteps) {
        paintGrid(source, CACHE_CELLS);
        const p = travel / travelSteps;
        setSignal(p, true);
        status.textContent = "Latent state is crossing the bus as raw tensor memory.";
        timer = window.setTimeout(tick, 34);
        return;
      }

      const arrived = travel - travelSteps;
      paintGrid(dest, arrived);
      setSignal(1, true);
      status.textContent = "planner-1 receives the slice directly into its context.";
      if (arrived >= CACHE_CELLS) {
        showComplete();
        return;
      }
      timer = window.setTimeout(tick, 26);
    };

    timer = window.setTimeout(tick, 180);
  };

  replay.addEventListener("click", play);
  window.addEventListener("resize", () => {
    // keep signal sane on resize; if complete, pin to end
    if (!signal || !track) return;
    if (replay.textContent === "Replay handoff") {
      setSignal(1, signal.classList.contains("is-active"));
    }
  });

  if (reduceMotion) {
    showComplete();
    return;
  }

  play();
}

setupCopyButtons();
setupNav();
setupReveal();
setupHandoff();
