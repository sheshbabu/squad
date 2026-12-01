import { SendIcon } from '../../commons/components/Icon.jsx';
import isMobile from '../../commons/utils/isMobile.js';
import './ChatInput.css';

const { useLayoutEffect } = React;

export function ChatInput({ inputRef, value, placeholder, isDisabled, canSend, top, leading, action, onChange, onSend }) {
  useLayoutEffect(() => {
    const textarea = inputRef.current;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  function handleChange(event) {
    onChange(event.target.value);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !isMobile()) {
      event.preventDefault();
      onSend();
    }
  }

  let actionButton = action;
  if (actionButton === undefined) {
    actionButton = <ChatInputButton isPrimary isDisabled={!canSend} onClick={onSend} title="Send"><SendIcon /></ChatInputButton>;
  }

  return (
    <div className={`chat-input ${leading !== undefined ? "has-leading" : ""}`}>
      {top}
      <div className="chat-input-row">
        {leading}
        <textarea
          ref={inputRef}
          className="chat-input-field"
          placeholder={placeholder}
          value={value}
          rows={1}
          disabled={isDisabled}
          onChange={handleChange}
          onKeyDown={handleKeyDown} />
        {actionButton}
      </div>
    </div>
  );
}

export function ChatInputButton({ isPrimary = false, isDisabled, title, onClick, children }) {
  return (
    <button type="button" className={`chat-input-button ${isPrimary ? "is-primary" : ""}`} onClick={onClick} disabled={isDisabled} title={title}>
      {children}
    </button>
  );
}
