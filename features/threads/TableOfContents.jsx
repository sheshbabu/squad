import './TableOfContents.css';

const { useState, useEffect } = React;

const MIN_ITEMS = 3;

export default function TableOfContents({ messages, scrollRef }) {
  const [visibleMessageIds, setVisibleMessageIds] = useState([]);

  const userMessages = messages.filter(message => message.role === "user" && message.content !== "");

  useEffect(() => {
    const container = scrollRef.current;
    const messageElements = container.querySelectorAll(".message-item.is-user[data-message-id]");
    const visibleIds = new Set();

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const messageId = entry.target.dataset.messageId;
        if (entry.isIntersecting) {
          visibleIds.add(messageId);
        } else {
          visibleIds.delete(messageId);
        }
      }
      setVisibleMessageIds(Array.from(visibleIds));
    }, { root: container });

    messageElements.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [messages]);

  if (userMessages.length < MIN_ITEMS) {
    return null;
  }

  function handleItemClick(messageId) {
    const element = scrollRef.current.querySelector(`[data-message-id="${messageId}"]`);
    element.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const items = userMessages.map((message, index) => {
    const messageId = String(message.messageId);
    const isVisible = visibleMessageIds.includes(messageId);

    // Staggers the reveal for the first few rows only, so long lists don't take ages to appear.
    const revealStep = Math.min(index, 4);
    return (
      <div key={messageId} className={`toc-item ${isVisible ? "is-visible" : ""}`} style={{ "--toc-reveal-step": revealStep }} onClick={() => handleItemClick(messageId)}>
        <span className="toc-bar"></span>
        <span className="toc-label">{message.content}</span>
      </div>
    );
  });

  return <div className="toc">{items}</div>;
}
