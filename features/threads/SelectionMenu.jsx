import { QuoteIcon, MessageCircleQuestionIcon } from '../../commons/components/Icon.jsx';
import './SelectionMenu.css';

const { useState, useEffect } = React;

export default function SelectionMenu({ containerRef, onQuote, onSideQuestion }) {
  const [selection, setSelection] = useState(null);

  useEffect(() => {
    const container = containerRef.current;

    function handlePointerUp() {
      setSelection(readSelection(container));
    }

    function handleSelectionChange() {
      if (window.getSelection().isCollapsed) {
        setSelection(null);
      }
    }

    function handleScroll() {
      setSelection(null);
    }

    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("selectionchange", handleSelectionChange);
    container.addEventListener("scroll", handleScroll);
    return () => {
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("selectionchange", handleSelectionChange);
      container.removeEventListener("scroll", handleScroll);
    };
  }, []);

  if (selection === null) {
    return null;
  }

  function handleMouseDown(event) {
    event.preventDefault();
  }

  function handleQuoteClick() {
    onQuote(selection.text);
    window.getSelection().removeAllRanges();
    setSelection(null);
  }

  function handleSideQuestionClick() {
    onSideQuestion(selection.text, selection.messageId);
    window.getSelection().removeAllRanges();
    setSelection(null);
  }

  return (
    <div className="selection-menu" style={{ top: selection.top, left: selection.left }} onMouseDown={handleMouseDown}>
      <button type="button" className="selection-menu-button" onClick={handleQuoteClick}><QuoteIcon />Quote</button>
      <button type="button" className="selection-menu-button" onClick={handleSideQuestionClick}><MessageCircleQuestionIcon />Side question</button>
    </div>
  );
}

function readSelection(container) {
  const selection = window.getSelection();
  if (selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) {
    return null;
  }

  const text = selection.toString().trim();
  if (text === "") {
    return null;
  }

  let endElement = range.endContainer;
  if (endElement.nodeType !== Node.ELEMENT_NODE) {
    endElement = endElement.parentElement;
  }
  const messageElement = endElement.closest("[data-message-id]");
  if (messageElement === null) {
    return null;
  }

  const rect = range.getBoundingClientRect();
  return { text, messageId: Number(messageElement.dataset.messageId), top: rect.top, left: rect.left + rect.width / 2 };
}
