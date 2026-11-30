import Button from '../../commons/components/Button.jsx';
import Markdown from '../../commons/components/Markdown.jsx';
import { CloseIcon, SendIcon } from '../../commons/components/Icon.jsx';
import ApiClient from '../../commons/http/ApiClient.js';
import isMobile from '../../commons/utils/isMobile.js';
import './SideQuestionPanel.css';

const { useState, useRef, useEffect, useLayoutEffect } = React;

export default function SideQuestionPanel({ threadId, sideQuestion, onClose }) {
  const isOpen = sideQuestion !== null;

  let content = null;
  if (isOpen) {
    content = <SideQuestion key={`${sideQuestion.messageId}-${sideQuestion.text}`} threadId={threadId} sideQuestion={sideQuestion} onClose={onClose} />;
  }

  return <div className={`side-question-panel ${isOpen ? "is-open" : ""}`}>{content}</div>;
}

function SideQuestion({ threadId, sideQuestion, onClose }) {
  const [turns, setTurns] = useState([]);
  const [content, setContent] = useState(`${quoteText(sideQuestion.text)}\n\n`);
  const [isAsking, setIsAsking] = useState(false);
  const textareaRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, []);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [content]);

  useLayoutEffect(() => {
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [turns, isAsking]);

  const canSend = content.trim() !== "" && !isAsking;

  function handleContentChange(event) {
    setContent(event.target.value);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !isMobile()) {
      event.preventDefault();
      handleSendClick();
    }
  }

  function handleSendClick() {
    if (!canSend) {
      return;
    }

    const question = content.trim();
    const nextTurns = [...turns, { role: "user", content: question }];
    setTurns(nextTurns);
    setContent("");
    setIsAsking(true);

    ApiClient.askSideQuestion(threadId, { messageId: sideQuestion.messageId, messages: nextTurns })
      .then(reply => setTurns(previous => [...previous, { role: "assistant", content: reply.content }]))
      .catch(() => {
        setTurns(turns);
        setContent(question);
      })
      .finally(() => setIsAsking(false));
  }

  const turnElements = turns.map((turn, index) => {
    if (turn.role === "user") {
      return (
        <div key={index} className="message-item is-user">
          <div className="message-item-bubble"><Markdown text={turn.content} /></div>
        </div>
      );
    }
    return <div key={index} className="message-item is-assistant"><Markdown text={turn.content} /></div>;
  });

  let thinkingElement = null;
  if (isAsking) {
    thinkingElement = <div className="chat-view-thinking"><span className="chat-view-thinking-text">Thinking</span></div>;
  }

  return (
    <div className="side-question-panel-inner">
      <div className="side-question-panel-header">
        <div className="side-question-panel-title">Side question</div>
        <Button variant="ghost" onClick={onClose} title="Close"><CloseIcon /></Button>
      </div>

      <div className="side-question-panel-messages" ref={scrollRef}>
        {turnElements}
        {thinkingElement}
      </div>

      <div className="composer">
        <div className="composer-box">
          <div className="composer-row">
            <textarea
              ref={textareaRef}
              className="composer-input"
              placeholder="Ask about this"
              value={content}
              rows={1}
              onChange={handleContentChange}
              onKeyDown={handleKeyDown} />
            <button type="button" className="composer-button is-primary" onClick={handleSendClick} disabled={!canSend} title="Send"><SendIcon /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function quoteText(text) {
  return text.split("\n").map(line => `> ${line}`).join("\n");
}
