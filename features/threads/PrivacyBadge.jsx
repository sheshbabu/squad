import { ShieldXIcon } from '../../commons/components/Icon.jsx';
import ApiClient from '../../commons/http/ApiClient.js';
import isChatPrivate from './isChatPrivate.js';
import './PrivacyBadge.css';

const { useState, useEffect } = React;

export default function PrivacyBadge({ bot, replyEndpoints, messages }) {
  const [zdrEndpoints, setZDREndpoints] = useState(null);

  useEffect(() => {
    ApiClient.getZDREndpoints(bot.gateway).then(setZDREndpoints);
  }, [bot.gateway]);

  if (zdrEndpoints === null || isChatPrivate(bot, replyEndpoints, messages, zdrEndpoints)) {
    return null;
  }

  return (
    <span className="privacy-badge color-red" title="The AI company may keep a copy of this chat">
      <ShieldXIcon />Not Private
    </span>
  );
}
