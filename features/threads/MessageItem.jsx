import Markdown from '../../commons/components/Markdown.jsx';
import { FileIcon, CopyIcon, CheckIcon, ChevronRightIcon } from '../../commons/components/Icon.jsx';
import { COPIED_DURATION, copyText, isClipboardAvailable } from '../../commons/utils/clipboard.js';
import formatDate from '../../commons/utils/formatDate.js';
import formatFullDate from '../../commons/utils/formatFullDate.js';
import ToolGroupIcon from '../../commons/components/ToolGroupIcon.jsx';
import { getSummaryLabel, getDoneLabel, getToolGroup } from './toolLabels.js';
import './MessageItem.css';

const { useState } = React;

export function MessageItem({ message }) {
  if (message.role === "user") {
    return <UserMessage message={message} />;
  }

  return <AssistantMessage message={message} />;
}

// Consecutive tool calls collapse into one line so a long chain of them doesn't push the reply off screen.
export function ToolActivity({ toolCalls, toolResultsById }) {
  const [isExpanded, setIsExpanded] = useState(false);

  function handleToggleClick() {
    setIsExpanded(previous => !previous);
  }

  const finishedToolCalls = toolCalls.filter(toolCall => toolResultsById[toolCall.id] !== undefined);
  if (finishedToolCalls.length === 0) {
    return null;
  }

  let detailsElement = null;
  if (isExpanded) {
    const items = finishedToolCalls.map(toolCall => <ToolCall key={toolCall.id} toolCall={toolCall} result={toolResultsById[toolCall.id]} />);
    detailsElement = <div className="message-item-activity-details">{items}</div>;
  }

  const classNames = ["message-item", "message-item-activity"];
  if (isExpanded) {
    classNames.push("is-expanded");
  }

  return (
    <div className={classNames.join(" ")}>
      <div className="message-item-activity-summary" onClick={handleToggleClick}>
        <span>{getSummaryLabel(finishedToolCalls)}</span>
        <ChevronRightIcon />
      </div>
      {detailsElement}
    </div>
  );
}

function UserMessage({ message }) {
  const attachments = message.attachments.map(attachment => <Attachment key={attachment.attachmentId} attachment={attachment} />);

  let attachmentsElement = null;
  if (attachments.length > 0) {
    attachmentsElement = <div className="message-item-attachments">{attachments}</div>;
  }

  let contentElement = null;
  if (message.content !== "") {
    contentElement = <Markdown text={message.content} />;
  }

  return (
    <div className="message-item is-user" data-message-id={message.messageId}>
      <div className="message-item-bubble">
        {contentElement}
        {attachmentsElement}
      </div>
      <MessageActions content={message.content} createdAt={message.createdAt} />
    </div>
  );
}

function AssistantMessage({ message }) {
  let contentElement = null;
  if (message.content !== "") {
    contentElement = <Markdown text={message.content} />;
  }

  let stoppedElement = null;
  if (message.isCancelled) {
    stoppedElement = <div className="message-item-stopped">Stopped</div>;
  }

  return (
    <div className="message-item is-assistant" data-message-id={message.messageId}>
      {contentElement}
      {stoppedElement}
      <MessageActions content={message.content} createdAt={message.createdAt} />
    </div>
  );
}

// Messages with no text, such as a tool-calling step or an attachment-only message, have nothing to copy, so the row is left out.
function MessageActions({ content, createdAt }) {
  const [isCopied, setIsCopied] = useState(false);

  if (content === "") {
    return null;
  }

  function handleCopyClick() {
    copyText(content, "Couldn't copy message.", () => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPIED_DURATION);
    });
  }

  let copyButton = null;
  if (isClipboardAvailable()) {
    let copyIcon = <CopyIcon />;
    if (isCopied) {
      copyIcon = <CheckIcon />;
    }
    copyButton = <button type="button" className="message-item-action" onClick={handleCopyClick} title="Copy">{copyIcon}</button>;
  }

  return (
    <div className="message-item-actions">
      <span className="message-item-time" title={formatFullDate(new Date(createdAt))}>{formatDate(new Date(createdAt))}</span>
      {copyButton}
    </div>
  );
}

function ToolCall({ toolCall, result }) {
  const [isExpanded, setIsExpanded] = useState(false);

  function handleToggleClick() {
    setIsExpanded(previous => !previous);
  }

  let detailsElement = null;
  if (isExpanded) {
    detailsElement = (
      <div className="message-item-tool-details">
        <pre>{formatArguments(toolCall.function.arguments)}</pre>
        <pre>{result.content}</pre>
      </div>
    );
  }

  const { label, detail } = getDoneLabel(toolCall);

  return (
    <div className={`message-item-tool ${isExpanded ? "is-expanded" : ""}`}>
      <div className="message-item-tool-summary" onClick={handleToggleClick}>
        <span className="message-item-tool-icon"><ToolGroupIcon groupId={getToolGroup(toolCall)} /></span>
        <span className="message-item-tool-label">{label}</span>
        <span className="message-item-tool-detail">{detail}</span>
        <ChevronRightIcon />
      </div>
      {detailsElement}
    </div>
  );
}

function Attachment({ attachment }) {
  const url = `/api/attachments/${attachment.attachmentId}/`;

  if (attachment.mimeType.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="message-item-image">
        <img src={url} alt={attachment.filename} />
      </a>
    );
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="message-item-file">
      <FileIcon />
      {attachment.filename}
    </a>
  );
}

function formatArguments(argumentsText) {
  try {
    return JSON.stringify(JSON.parse(argumentsText), null, 2);
  } catch (error) {
    return argumentsText;
  }
}
