import Button from '../../commons/components/Button.jsx';
import Input from '../../commons/components/Input.jsx';
import SegmentedControl from '../../commons/components/SegmentedControl.jsx';
import { CheckboxCheckedIcon, CheckboxUncheckedIcon } from '../../commons/components/Icon.jsx';
import ApiClient from '../../commons/http/ApiClient.js';

const { useState } = React;

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "once", label: "Once" },
];

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export default function ScheduleForm({ botId, schedule, onSaved, onCancel }) {
  const [name, setName] = useState(schedule?.name ?? "");
  const [prompt, setPrompt] = useState(schedule?.prompt ?? "");
  const [frequency, setFrequency] = useState(schedule?.frequency ?? "daily");
  const [timeOfDay, setTimeOfDay] = useState(schedule?.timeOfDay ?? "08:00");
  const [weekdays, setWeekdays] = useState(schedule?.weekdays ?? [1, 2, 3, 4, 5]);
  const [runDate, setRunDate] = useState(schedule?.runDate || getTodayDate());
  const [isSaving, setIsSaving] = useState(false);

  function handleWeekdayChange(weekday) {
    setWeekdays(previous => {
      if (previous.includes(weekday)) {
        return previous.filter(item => item !== weekday);
      }
      return [...previous, weekday].sort();
    });
  }

  function handleSaveClick() {
    setIsSaving(true);

    const payload = { name, prompt, frequency, timeOfDay, weekdays, runDate, isEnabled: schedule?.isEnabled ?? true };
    let promise;
    if (schedule === null) {
      promise = ApiClient.createSchedule(botId, payload);
    } else {
      promise = ApiClient.updateSchedule(botId, schedule.scheduleId, payload);
    }

    promise
      .then(onSaved)
      .finally(() => setIsSaving(false));
  }

  let weekdaysElement = null;
  if (frequency === "weekly") {
    const checkboxes = WEEKDAYS.map(weekday => {
      const isChecked = weekdays.includes(weekday.value);
      let icon = <CheckboxUncheckedIcon />;
      if (isChecked) {
        icon = <CheckboxCheckedIcon />;
      }
      return (
        <button key={weekday.value} type="button" className={`schedules-pane-weekday ${isChecked ? "is-checked" : ""}`} aria-pressed={isChecked} onClick={() => handleWeekdayChange(weekday.value)}>
          {icon}
          {weekday.label}
        </button>
      );
    });
    weekdaysElement = <div className="schedules-pane-weekdays">{checkboxes}</div>;
  }

  let dateElement = null;
  if (frequency === "once") {
    dateElement = <input type="date" className="schedules-pane-time" value={runDate} onChange={event => setRunDate(event.target.value)} />;
  }

  return (
    <div className="schedules-pane is-form">
      <Input id="schedule-name" label="Name" placeholder="Morning briefing" value={name} onChange={event => setName(event.target.value)} />
      <Input id="schedule-prompt" label="Task" type="textarea" placeholder="Summarise the top Hacker News stories from the last day." value={prompt} onChange={event => setPrompt(event.target.value)} />

      <div className="form-field-container">
        <label>When</label>
        <div className="schedules-pane-when">
          <SegmentedControl options={FREQUENCY_OPTIONS} value={frequency} onChange={setFrequency} />
          {dateElement}
          <input type="time" className="schedules-pane-time" value={timeOfDay} onChange={event => setTimeOfDay(event.target.value)} />
        </div>
        {weekdaysElement}
      </div>

      <div className="schedules-pane-footer">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" onClick={handleSaveClick} isDisabled={isSaving || name.trim() === "" || prompt.trim() === ""}>Save</Button>
      </div>
    </div>
  );
}

function getTodayDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}
