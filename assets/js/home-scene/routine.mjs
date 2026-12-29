import { poolActivityRoom } from "./pool-activity.mjs";
import { trainingAt } from "./training.mjs";

// Pure clock/state functions. The scene follows an authored routine, never telemetry.
export function pacificClock(date, timeZone = "America/Los_Angeles") {
  const fields = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  );
  return {
    minute: Number(fields.hour) * 60 + Number(fields.minute),
    weekend: fields.weekday === "Sat" || fields.weekday === "Sun",
    dateKey: `${fields.year}-${fields.month}-${fields.day}`,
  };
}

// Minutes from the start of desk work, or from midnight. The visitor sees a
// different way of using the same study. Meals, gym sessions and room changes
// keep their authored times. Photoreal keeps the original day.
const studyBreaks = {
  // A quick reference check between sprints.
  cosmic: { work: [[60, 70]], coding: [[50, 60]] },
  // Compare a specimen against the guide, write, then look it up again.
  "field-guide": {
    work: [
      [5, 30],
      [100, 115],
    ],
    coding: [[15, 30]],
  },
  // Leave a long reading stretch before dusk and another in the quiet hour.
  pencil: { work: [[130, 170]], weekend: [[5, 45]], coding: [[60, 100]] },
  // Two studies with a return to the screen in between.
  paint: {
    work: [
      [15, 45],
      [105, 135],
    ],
    weekend: [
      [10, 40],
      [75, 105],
    ],
    coding: [[20, 50]],
  },
  // Put the keyboard aside as the day cools.
  thermal: { work: [[175, 210]], weekend: [[95, 120]], coding: [[140, 180]] },
  // Three short passes in register.
  silkscreen: {
    work: [
      [15, 25],
      [75, 85],
      [135, 145],
    ],
    weekend: [
      [15, 25],
      [55, 65],
      [95, 105],
    ],
    coding: [
      [15, 25],
      [75, 85],
      [135, 145],
    ],
  },
};

function studyActivity(look, id, clock, minute, start) {
  const score = studyBreaks[look];
  if (!score || (id !== "work" && id !== "coding")) return id;
  const windows = id === "work" && clock.weekend && score.weekend ? score.weekend : score[id];
  const at = id === "coding" ? minute : minute - start;
  return windows?.some(([from, to]) => at >= from && at < to) ? "reading" : id;
}

export function resolveRoutine(config, date = new Date(), preview = null, look = "realistic") {
  const clock = pacificClock(date, config.timeZone);
  const minute = preview?.minute == null ? clock.minute : Math.max(0, Math.min(1439, Number(preview.minute) || 0));
  const schedule = clock.weekend ? config.weekend : config.weekday;
  let id = schedule[0][1],
    slot = 0;
  schedule.forEach(([start, activity], index) => {
    if (minute >= start) {
      id = activity;
      slot = index;
    }
  });
  // The gym slot follows the training program: a rest day (Sundays, and the days the body asked
  // for) becomes downtime, and the session ends when its last set and note are done, so the next
  // activity starts early instead of an hour of standing around.
  const asked = Boolean(preview?.activity && config.activities[preview.activity]);
  let training = null;
  if (config.training && (asked ? preview.activity === "workout" : id === "workout")) {
    training = trainingAt(config.training, clock.dateKey, minute, 0, { force: asked });
    if (!asked) {
      if (!training.plan) id = config.training.restActivity;
      else if (minute >= training.endMinute) id = schedule[Math.min(slot + 1, schedule.length - 1)][1];
      if (id !== "workout") training = null;
    }
  }
  if (asked) id = preview.activity;
  else if (config.activities.reading && config.activities.reading.room === config.activities[id]?.room) {
    id = studyActivity(look, id, clock, minute, schedule[slot][0]);
  }
  const activity = config.activities[id];
  const dayHash = [...clock.dateKey].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 0) >>> 0;
  const drink = ["whiskey", "cocktail", "beer", "coffee"][dayHash % 4];
  const station = id === "lounge" && drink === "whiskey" && config.furniture?.find((a) => a.id === activity.whiskeyStation);
  const palette = minute < 300 || minute >= 1200 ? "evening" : minute < 660 ? "morning" : minute < 900 ? "noon" : "afternoon";
  return {
    ...activity,
    ...(station ? { room: station.room, station: station.id } : {}),
    ...clock,
    minute,
    id,
    clip: station || (id === "lounge" && minute % 6 >= 2) ? "lounge" : activity.clip,
    prop: activity.prop === "evening" ? drink : activity.prop,
    palette,
    live: preview === null,
    training,
  };
}

// A routine may occupy a furniture station without moving the room's public visit spot.
export function routineRoom(config, routine) {
  if (routine?.sequence === "pool") return poolActivityRoom(config, routine.room);
  const room = config?.rooms?.find((r) => r.id === routine?.room);
  const station = routine?.station && config?.furniture?.find((a) => a.id === routine.station && a.room === room?.id);
  return station ? { ...room, actor: [...station.position], facing: station.yaw || 0, walkActor: undefined, bedTransfer: undefined } : room;
}

export function formatMinute(minute) {
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export function createExplorationState() {
  let preview = null;
  let following = true;
  return {
    get preview() {
      return preview;
    },
    get following() {
      return following;
    },
    explore() {
      following = false;
    },
    // The page's own hour (sun-arc.mjs) keeps the camera on Sirui; the scene's slider ends that.
    setTime(minute, follow = false) {
      preview = { minute };
      following &&= follow;
    },
    setActivity(activity, minute) {
      preview = { activity, minute };
      following = false;
    },
    now() {
      preview = null;
      following = true;
    },
  };
}
// A new arrival on refresh; changing view or material keeps this same person.
export function chooseArrivalAvatar(ids, previous, random = Math.random) {
  const choices = ids.filter((id) => id !== previous);
  const pool = choices.length ? choices : ids;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
