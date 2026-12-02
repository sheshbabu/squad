import Button from '../../commons/components/Button.jsx';
import Markdown from '../../commons/components/Markdown.jsx';
import Spinner from '../../commons/components/Spinner.jsx';
import EmptyState from '../../commons/components/EmptyState.jsx';
import { openModal } from '../../commons/components/Modal.jsx';
import BotAvatar from '../../commons/components/BotAvatar.jsx';
import { BackIcon, RetryIcon, MaximizeIcon, MinimizeIcon, ArrowDownLongIcon } from '../../commons/components/Icon.jsx';
import { useLayout } from '../../commons/contexts/LayoutContext.jsx';
import isMobile from '../../commons/utils/isMobile.js';
import { getRunningLabel } from './toolLabels.js';
import ApiClient from '../../commons/http/ApiClient.js';
import navigateTo from '../../commons/utils/navigateTo.js';
import useIsOnline from '../../commons/utils/useIsOnline.js';
import { MessageItem, ToolActivity } from './MessageItem.jsx';
import Composer from './Composer.jsx';
import SelectionMenu from './SelectionMenu.jsx';
import TableOfContents from './TableOfContents.jsx';
import SideQuestionPanel from './SideQuestionPanel.jsx';
import ThinkingIndicator from './ThinkingIndicator.jsx';
import ThreadMenu from './ThreadMenu.jsx';
import RenameThreadModal from './RenameThreadModal.jsx';
import ThreadDetailsModal from './ThreadDetailsModal.jsx';
import DeleteThreadModal from './DeleteThreadModal.jsx';
import mergeMessages from './mergeMessages.js';
import { buildChatItems, getToolResultsById } from './buildChatItems.js';
import PrivacyBadge from './PrivacyBadge.jsx';
import useThreadStream from './useThreadStream.js';
import './ChatView.css';

const { useState, useEffect, useRef, useLayoutEffect } = React;

export default function ChatView({ bot, threadId, backPath, onThreadChange, onThreadDeleted }) {
  const { isChatExpanded, toggleChatExpanded } = useLayout();
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [partialText, setPartialText] = useState("");
  const [isLoading, setIsLoading] = useState(threadId !== undefined);
  const [isLoadingEarlier, setIsLoadingEarlier] = useState(false);
  const [replyEndpoints, setReplyEndpoints] = useState([]);
  const [quote, setQuote] = useState(null);
  const [sideQuestion, setSideQuestion] = useState(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const isOnline = useIsOnline();

  const scrollRef = useRef(null);
  const isFirstLoadRef = useRef(true);
  const scrollHeightBeforeEarlierRef = useRef(null);

  function loadLatestTurns() {
    return ApiClient.getThread(threadId)
      .then(response => {
        setThread({ ...response.thread, isUnread: false });
        markReadIfUnread(response.thread.isUnread);
        setMessages(previous => mergeMessages(previous, response.messages));
        setReplyEndpoints(response.replyEndpoints);

        // Only the first load knows about older turns, later refetches only catch up on recent ones.
        if (isFirstLoadRef.current) {
          setHasMore(response.hasMore);
          isFirstLoadRef.current = false;
        }
      })
      .finally(() => setIsLoading(false));
  }

  function markReadIfUnread(isUnread) {
    if (isUnread) {
      ApiClient.markThreadRead(threadId);
    }
  }

  useEffect(() => {
    if (threadId !== undefined) {
      loadLatestTurns();
    }
  }, [threadId]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key === "\\" && !isMobile()) {
        event.preventDefault();
        toggleChatExpanded();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [toggleChatExpanded]);

  useEffect(() => {
    if (thread !== null) {
      onThreadChange(thread);
    }
  }, [thread, onThreadChange]);

  useThreadStream(threadId, {
    onOpen: loadLatestTurns,
    onDelta: data => setPartialText(previous => previous + data.text),
    onReset: () => setPartialText(""),
    onMessage: message => {
      setMessages(previous => mergeMessages(previous, [message]));
      if (message.role === "assistant") {
        setPartialText("");
      }
    },
    onStatus: data => {
      setThread(previous => updateLoadedThread(previous, { status: data.status, errorMessage: data.errorMessage, updatedAt: new Date().toISOString() }));
      markReadIfUnread(data.isUnread);
    },
    onThread: updated => setThread(previous => updateLoadedThread(previous, { title: updated.title })),
  });

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (container === null) {
      return;
    }

    // Loading earlier turns grows the list upwards, so the view is shifted to keep the same message on screen.
    if (scrollHeightBeforeEarlierRef.current !== null) {
      container.scrollTop += container.scrollHeight - scrollHeightBeforeEarlierRef.current;
      scrollHeightBeforeEarlierRef.current = null;
      return;
    }

    if (isAtBottom) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, partialText, thread?.status]);

  function handleScroll() {
    const container = scrollRef.current;
    setIsAtBottom(container.scrollHeight - container.scrollTop - container.clientHeight < 80);
  }

  function handleLoadEarlierClick() {
    setIsLoadingEarlier(true);
    ApiClient.getEarlierMessages(threadId, messages[0].messageId)
      .then(response => {
        scrollHeightBeforeEarlierRef.current = scrollRef.current.scrollHeight;
        setMessages(previous => mergeMessages(response.messages, previous));
        setHasMore(response.hasMore);
      })
      .finally(() => setIsLoadingEarlier(false));
  }

  function handleSend(content, attachmentIds) {
    setIsAtBottom(true);

    if (threadId === undefined) {
      return ApiClient.createThread(bot.botId, { content, attachmentIds })
        .then(createdThread => {
          onThreadChange(createdThread);
          navigateTo(`/bots/${bot.botId}/threads/${createdThread.threadId}`, false, true);
        });
    }

    return ApiClient.sendMessage(threadId, { content, attachmentIds })
      .then(message => {
        setMessages(previous => mergeMessages(previous, [message]));
        setThread(previous => ({ ...previous, status: "working", errorMessage: "" }));
      });
  }

  function handleScrollToBottomClick() {
    scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function handleQuote(text) {
    setQuote({ text });
  }

  function handleSideQuestion(text, messageId) {
    setSideQuestion({ text, messageId });
  }

  function handleSideQuestionClose() {
    setSideQuestion(null);
  }

  function handleStop() {
    ApiClient.cancelThread(threadId);
  }

  function handleRetryClick() {
    ApiClient.retryThread(threadId)
      .then(() => setThread(previous => ({ ...previous, status: "working", errorMessage: "" })));
  }

  function handleRenameClick() {
    openModal(<RenameThreadModal thread={thread} onRenamed={updated => setThread(previous => updateLoadedThread(previous, { title: updated.title }))} />);
  }

  function handleDetailsClick() {
    openModal(<ThreadDetailsModal thread={thread} bot={bot} />);
  }

  function handleDeleteClick() {
    openModal(<DeleteThreadModal thread={thread} onDeleted={onThreadDeleted} />);
  }

  function handleExpandToggleClick() {
    toggleChatExpanded();
  }

  function handleBackClick() {
    navigateTo(backPath);
  }

  if (isLoading) {
    return <div className="chat-view is-loading"><Spinner /></div>;
  }

  const isWorking = thread !== null && thread.status === "working";

  let expandButton = null;
  if (!isMobile()) {
    let expandIcon = <MaximizeIcon />;
    if (isChatExpanded) {
      expandIcon = <MinimizeIcon />;
    }
    expandButton = <Button variant="ghost" onClick={handleExpandToggleClick} title="Expand (Cmd+\)">{expandIcon}</Button>;
  }

  let heading = <div className="chat-view-title">New chat</div>;
  if (thread !== null) {
    heading = <ThreadMenu title={thread.title} onRenameClick={handleRenameClick} onDetailsClick={handleDetailsClick} onDeleteClick={handleDeleteClick} />;
  }

  let loadEarlierButton = null;
  if (hasMore) {
    loadEarlierButton = (
      <div className="chat-view-load-earlier">
        <Button variant="primary" onClick={handleLoadEarlierClick} isDisabled={isLoadingEarlier}>Load 10 more</Button>
      </div>
    );
  }

  const toolResultsById = getToolResultsById(messages);
  const messageItems = buildChatItems(messages, isWorking, partialText).map(item => {
    if (item.toolCalls !== undefined) {
      return <ToolActivity key={item.key} toolCalls={item.toolCalls} toolResultsById={toolResultsById} />;
    }
    return <MessageItem key={item.key} message={item.message} />;
  });

  let emptyState = null;
  if (thread === null) {
    emptyState = <EmptyState icon={<span className={`color-${bot.color}`}><BotAvatar name={bot.icon} /></span>} title={`Chat with ${bot.name}`} />;
  }

  let progressElement = null;
  if (partialText !== "") {
    progressElement = (
      <div className="chat-view-partial">
        <Markdown text={partialText} />
      </div>
    );
  } else if (isWorking) {
    const lastToolCalls = messages.findLast(message => message.role === "assistant" && message.toolCalls.length > 0)?.toolCalls ?? [];
    const runningToolCall = lastToolCalls.find(toolCall => toolResultsById[toolCall.id] === undefined);

    // An error message on a working thread is the reason a retry is waiting.
    let statusText = "Thinking";
    if (thread.errorMessage !== "") {
      statusText = thread.errorMessage;
    } else if (runningToolCall !== undefined) {
      statusText = getRunningLabel(runningToolCall);
    }
    progressElement = <ThinkingIndicator text={statusText} />;
  }

  let errorElement = null;
  if (thread !== null && thread.status === "failed") {
    errorElement = (
      <div className="chat-view-error">
        <div className="chat-view-error-message">{thread.errorMessage || "The reply failed."}</div>
        <Button onClick={handleRetryClick} isDisabled={!isOnline}><RetryIcon />Retry</Button>
      </div>
    );
  }

  let scrollToBottomButton = null;
  if (!isAtBottom) {
    scrollToBottomButton = (
      <div className="chat-view-scroll-anchor">
        <button type="button" className="chat-view-scroll-button" onClick={handleScrollToBottomClick} title="Scroll to bottom"><ArrowDownLongIcon /></button>
      </div>
    );
  }

  let tableOfContents = null;
  if (isChatExpanded && sideQuestion === null) {
    tableOfContents = <TableOfContents messages={messages} scrollRef={scrollRef} />;
  }

  return (
    <div className="chat-view">
      <div className="chat-view-main">
        <div className="chat-view-header">
          <Button variant="ghost" className="chat-view-back" onClick={handleBackClick}><BackIcon /></Button>
          <div className="chat-view-heading">{heading}</div>
          <PrivacyBadge bot={bot} replyEndpoints={replyEndpoints} messages={messages} />
          {expandButton}
        </div>

        <div className="chat-view-messages" ref={scrollRef} onScroll={handleScroll}>
          <div className="chat-view-column">
            {loadEarlierButton}
            {emptyState}
            {messageItems}
            {progressElement}
            {errorElement}
          </div>
        </div>

        {tableOfContents}
        <SelectionMenu containerRef={scrollRef} onQuote={handleQuote} onSideQuestion={handleSideQuestion} />
        {scrollToBottomButton}
        <Composer bot={bot} quote={quote} isNewChat={threadId === undefined} isWorking={isWorking} isDisabled={!isOnline} onSend={handleSend} onStop={handleStop} />
      </div>

      <SideQuestionPanel threadId={threadId} sideQuestion={sideQuestion} onClose={handleSideQuestionClose} />
    </div>
  );
}

// An event can arrive before the first load finishes, and that load already includes its effect.
function updateLoadedThread(thread, changes) {
  if (thread === null) {
    return thread;
  }
  return { ...thread, ...changes };
}
