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
    <span className="privacy-badge color-red" title="Replies may come from a provider that stores prompts. Pin a zero data retention provider in the bot's Model settings.">
      <ShieldXIcon />Not Private
    </span>
  );
}
