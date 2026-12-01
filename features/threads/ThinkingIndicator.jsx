import './ThinkingIndicator.css';

export default function ThinkingIndicator({ text = "Thinking" }) {
  return <div className="thinking-indicator"><span className="thinking-indicator-text">{text}</span></div>;
}
