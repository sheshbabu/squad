import isMobile from '../utils/isMobile.js';
import './Tooltip.css';

const SHOW_DELAY = 400;
const HIDE_DURATION = 150;
const SPACING = 8;

let activeTooltip = null;
let showTimeout = null;

function init() {
  if (isMobile()) {
    return;
  }

  convertTitles(document.body);

  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        convertTitle(mutation.target);
      }
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          convertTitles(node);
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["title"] });

  document.addEventListener("mouseover", handleMouseOver);
  document.addEventListener("mouseout", handleMouseOut);
  document.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);
}

function convertTitles(root) {
  convertTitle(root);
  root.querySelectorAll("[title]").forEach(convertTitle);
}

function convertTitle(element) {
  const title = element.getAttribute("title");
  if (title === null || title === "") {
    return;
  }
  element.setAttribute("data-tooltip", title);
  element.removeAttribute("title");
}

function handleMouseOver(event) {
  const element = event.target.closest("[data-tooltip]");
  if (element !== null) {
    showTooltip(element);
  }
}

function handleMouseOut(event) {
  const element = event.target.closest("[data-tooltip]");
  if (element !== null) {
    hideTooltip();
  }
}

function showTooltip(element) {
  clearTimeout(showTimeout);

  showTimeout = setTimeout(() => {
    removeTooltip(activeTooltip);

    const tooltip = document.createElement("div");
    tooltip.className = "tooltip";
    tooltip.textContent = element.getAttribute("data-tooltip");
    document.body.appendChild(tooltip);

    const position = calculatePosition(element.getBoundingClientRect(), tooltip.getBoundingClientRect());
    tooltip.style.left = `${position.left}px`;
    tooltip.style.top = `${position.top}px`;
    tooltip.classList.add(position.placement);

    activeTooltip = tooltip;
    requestAnimationFrame(() => tooltip.classList.add("is-visible"));
  }, SHOW_DELAY);
}

function hideTooltip() {
  clearTimeout(showTimeout);

  if (activeTooltip === null) {
    return;
  }

  const tooltip = activeTooltip;
  activeTooltip = null;
  tooltip.classList.remove("is-visible");
  setTimeout(() => removeTooltip(tooltip), HIDE_DURATION);
}

function removeTooltip(tooltip) {
  if (tooltip !== null) {
    tooltip.remove();
  }
}

function calculatePosition(anchorRect, tooltipRect) {
  const centeredLeft = anchorRect.left + anchorRect.width / 2 - tooltipRect.width / 2;
  const centeredTop = anchorRect.top + anchorRect.height / 2 - tooltipRect.height / 2;

  const positions = [
    { placement: "top", left: centeredLeft, top: anchorRect.top - tooltipRect.height - SPACING },
    { placement: "bottom", left: centeredLeft, top: anchorRect.bottom + SPACING },
    { placement: "left", left: anchorRect.left - tooltipRect.width - SPACING, top: centeredTop },
    { placement: "right", left: anchorRect.right + SPACING, top: centeredTop },
  ];

  const fitting = positions.find(position => isInsideWindow(position, tooltipRect));
  return keepInsideWindow(fitting ?? positions[0], tooltipRect);
}

function isInsideWindow(position, tooltipRect) {
  return position.left >= 0 && position.top >= 0 && position.left + tooltipRect.width <= window.innerWidth && position.top + tooltipRect.height <= window.innerHeight;
}

function keepInsideWindow(position, tooltipRect) {
  return {
    placement: position.placement,
    left: Math.max(SPACING, Math.min(position.left, window.innerWidth - tooltipRect.width - SPACING)),
    top: Math.max(SPACING, Math.min(position.top, window.innerHeight - tooltipRect.height - SPACING)),
  };
}

export default { init };
