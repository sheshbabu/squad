import { CalendarIcon, ClockIcon, DatabaseIcon, FileIcon, HistoryIcon, GlobeIcon, InboxIcon, NewspaperIcon, NotepadIcon, ToolIcon } from './Icon.jsx';

const GROUP_ICONS = {
  memory: <DatabaseIcon />,
  files: <FileIcon />,
  chats: <HistoryIcon />,
  schedules: <ClockIcon />,
  web: <GlobeIcon />,
  hackernews: <NewspaperIcon />,
  reddit: <NewspaperIcon />,
  zen: <NotepadIcon />,
  calendar: <CalendarIcon />,
  notify: <InboxIcon />,
};

export default function ToolGroupIcon({ groupId }) {
  return GROUP_ICONS[groupId] ?? <ToolIcon />;
}
