import { SendIcon, StopIcon, PlusIcon, CloseIcon, FileIcon } from '../../commons/components/Icon.jsx';
import Spinner from '../../commons/components/Spinner.jsx';
import showToast from '../../commons/components/Toast.jsx';
import ApiClient from '../../commons/http/ApiClient.js';
import isMobile from '../../commons/utils/isMobile.js';
import { isModalOpen } from '../../commons/components/Modal.jsx';
import './Composer.css';

const { useState, useRef, useEffect, useLayoutEffect } = React;

const ACCEPTED_TYPES_BY_MODALITY = {
  image: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  file: ["application/pdf"],
};

export default function Composer({ botId, quote, inputModalities, isNewChat, isWorking, isDisabled, onSend, onStop }) {
  const [content, setContent] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const wasWorkingRef = useRef(isWorking);
  const nextAttachmentKeyRef = useRef(0);
  const dragDepthRef = useRef(0);

  let supportedModalities = Object.keys(ACCEPTED_TYPES_BY_MODALITY);
  if (inputModalities !== null) {
    supportedModalities = supportedModalities.filter(modality => inputModalities.includes(modality));
  }
  const acceptedTypes = supportedModalities.flatMap(modality => ACCEPTED_TYPES_BY_MODALITY[modality]);
  const canAttach = acceptedTypes.length > 0;

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [content]);

  useEffect(() => {
    if (isNewChat) {
      focusInput();
    }
  }, []);

  useEffect(() => {
    if (quote === null) {
      return;
    }

    const quotedText = quote.text.split("\n").map(line => `> ${line}`).join("\n");
    setContent(previous => {
      if (previous.trim() === "") {
        return `${quotedText}\n\n`;
      }
      return `${previous.trimEnd()}\n\n${quotedText}\n\n`;
    });
    textareaRef.current.focus();
  }, [quote]);

  useEffect(() => {
    if (wasWorkingRef.current && !isWorking) {
      focusInput();
    }
    wasWorkingRef.current = isWorking;
  }, [isWorking]);

  // Drag events fire on every element the pointer crosses, so a running count tells when the drag has really left the window.
  useEffect(() => {
    function isFileDrag(event) {
      return event.dataTransfer.types.includes("Files");
    }

    function handleDragEnter(event) {
      if (!isFileDrag(event)) {
        return;
      }
      dragDepthRef.current += 1;
      setIsDragging(true);
    }

    function handleDragLeave(event) {
      if (!isFileDrag(event)) {
        return;
      }
      dragDepthRef.current -= 1;
      if (dragDepthRef.current === 0) {
        setIsDragging(false);
      }
    }

    function handleDragOver(event) {
      if (isFileDrag(event)) {
        event.preventDefault();
      }
    }

    function handleDrop(event) {
      if (!isFileDrag(event)) {
        return;
      }
      event.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);
      addFiles(Array.from(event.dataTransfer.files));
    }

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
    };
  }, [botId, acceptedTypes.join(",")]);

  const isUploading = attachments.some(attachment => attachment.attachmentId === null);
  const hasInput = content.trim() !== "" || attachments.length > 0;
  const canSend = hasInput && !isDisabled && !isWorking && !isUploading && !isSending;

  // Phones would pop the keyboard up unasked, and focus is never taken from an open modal or another field being typed in.
  function focusInput() {
    if (isMobile() || isModalOpen()) {
      return;
    }

    const activeElement = document.activeElement;
    const isTypingElsewhere = activeElement !== null && activeElement !== textareaRef.current && activeElement.matches("input, textarea, [contenteditable]");
    if (isTypingElsewhere) {
      return;
    }

    textareaRef.current.focus();
  }

  function handleContentChange(event) {
    setContent(event.target.value);
  }

  // On phones Enter adds a new line, since there is no Shift key to hold.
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

    setIsSending(true);
    onSend(content.trim(), attachments.map(attachment => attachment.attachmentId))
      .then(() => {
        setContent("");
        setAttachments([]);
      })
      .finally(() => setIsSending(false));
  }

  function handleAttachClick() {
    fileInputRef.current.click();
  }

  function handleFilesSelected(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    addFiles(files);
  }

  function addFiles(files) {
    const rejectedFiles = files.filter(file => !acceptedTypes.includes(file.type));
    if (!canAttach) {
      showToast("This model only reads text");
    } else if (rejectedFiles.length > 0) {
      showToast(`Can't attach ${rejectedFiles.map(file => file.name).join(", ")}`);
    }

    files.filter(file => acceptedTypes.includes(file.type)).forEach(uploadFile);
  }

  function uploadFile(file) {
    const key = nextAttachmentKeyRef.current;
    nextAttachmentKeyRef.current += 1;
    setAttachments(previous => [...previous, { key, filename: file.name, mimeType: file.type, attachmentId: null }]);

    ApiClient.uploadAttachment(botId, file)
      .then(uploaded => {
        setAttachments(previous => previous.map(attachment => {
          if (attachment.key !== key) {
            return attachment;
          }
          return { ...attachment, attachmentId: uploaded.attachmentId };
        }));
      })
      .catch(() => removeAttachment(key));
  }

  function removeAttachment(key) {
    setAttachments(previous => previous.filter(attachment => attachment.key !== key));
  }

  const attachmentCards = attachments.map(attachment => {
    const isImage = attachment.mimeType.startsWith("image/");

    let preview = <div className="composer-attachment-tile"><Spinner /></div>;
    if (attachment.attachmentId !== null && isImage) {
      preview = <img className="composer-attachment-thumbnail" src={`/api/attachments/${attachment.attachmentId}/`} alt={attachment.filename} />;
    } else if (attachment.attachmentId !== null) {
      preview = <div className="composer-attachment-tile"><FileIcon /></div>;
    }

    let info = null;
    if (!isImage) {
      const typeLabel = attachment.mimeType.split("/")[1].toUpperCase();
      info = (
        <div className="composer-attachment-info">
          <span className="composer-attachment-name">{attachment.filename}</span>
          <span className="composer-attachment-type">{typeLabel}</span>
        </div>
      );
    }

    return (
      <div key={attachment.key} className={`composer-attachment ${isImage ? "is-image" : ""}`} title={attachment.filename}>
        {preview}
        {info}
        <button type="button" className="composer-attachment-remove" onClick={() => removeAttachment(attachment.key)} title="Remove"><CloseIcon /></button>
      </div>
    );
  });

  let attachmentsElement = null;
  if (attachmentCards.length > 0) {
    attachmentsElement = <div className="composer-attachments">{attachmentCards}</div>;
  }

  let dropOverlay = null;
  if (isDragging) {
    dropOverlay = <div className="composer-drop-overlay"><div className="composer-drop-overlay-label">Drop files here</div></div>;
  }

  let actionButton = <button type="button" className="composer-button is-primary" onClick={handleSendClick} disabled={!canSend} title="Send"><SendIcon /></button>;
  if (isWorking) {
    actionButton = <button type="button" className="composer-button is-primary" onClick={onStop} disabled={isDisabled} title="Stop"><StopIcon /></button>;
  }

  let attachTitle = "Attach files";
  if (!canAttach) {
    attachTitle = "This model only reads text";
  }

  let placeholder = "Message";
  if (isDisabled) {
    placeholder = "Offline";
  }

  return (
    <div className="composer">
      {dropOverlay}
      <div className="composer-box">
        {attachmentsElement}
        <div className="composer-row">
          <button type="button" className="composer-button" onClick={handleAttachClick} disabled={isDisabled || !canAttach} title={attachTitle}><PlusIcon /></button>
          <input type="file" ref={fileInputRef} className="composer-file-input" accept={acceptedTypes.join(",")} multiple onChange={handleFilesSelected} />
          <textarea
            ref={textareaRef}
            className="composer-input"
            placeholder={placeholder}
            value={content}
            rows={1}
            disabled={isDisabled}
            onChange={handleContentChange}
            onKeyDown={handleKeyDown} />
          {actionButton}
        </div>
      </div>
    </div>
  );
}
