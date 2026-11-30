const examples = [
  { name: "block", measurements: [.98, .06, .99] },
  { name: "block", measurements: [.92, .10, .95] },
  { name: "block", measurements: [.95, .08, .97] },
  { name: "cylinder", measurements: [.34, .91, .93] },
  { name: "cylinder", measurements: [.29, .87, .90] },
  { name: "cylinder", measurements: [.32, .92, .96] },
  { name: "wedge", measurements: [.72, .06, .26] },
  { name: "wedge", measurements: [.67, .08, .30] },
  { name: "wedge", measurements: [.70, .04, .28] },
];

function classify(measurements) {
  const neighbors = examples.map(({ name, measurements: example }) => ({
    name,
    distance: example.reduce((sum, value, index) => sum + (value - measurements[index]) ** 2, 0),
  })).sort((a, b) => a.distance - b.distance).slice(0, 3);

  const votes = new Map();
  for (const { name } of neighbors) votes.set(name, (votes.get(name) ?? 0) + 1);
  return [...votes].sort((a, b) => b[1] - a[1])[0][0];
}

export const home = [.66, 1.04, .54];
const pickup = [.57, .28, .86];
const slip = [.75, .30, .94];
export const trays = [
  { name: "block", position: [1.20, .28, .27], label: "A" },
  { name: "cylinder", position: [1.03, .28, -.27], label: "B" },
  { name: "wedge", position: [.82, .28, -.86], label: "C" },
];

export const tasks = {
  sort: { shape: "wedge", measurements: [.69, .08, .29], start: pickup },
  stack: { shape: "cylinder", measurements: [.30, .90, .95], start: pickup, goal: [1.09, .58, -.47] },
  recover: { shape: "block", measurements: [.93, .07, .95], start: pickup, goal: [1.09, .28, -.47] },
};

function above([x, y, z], height = .52) {
  return [x, y + height, z];
}

function makeFrame(time, hand, part, grip = 0) {
  return { time, hand, part, grip };
}

export function makeSequence(taskId) {
  const task = tasks[taskId];
  const label = classify(task.measurements);
  const tray = trays.find((item) => item.name === label);
  const goal = task.goal ?? tray.position;
  const { start } = task;
  const frames = [
    makeFrame(0, home, start),
    makeFrame(2.2, home, start),
    makeFrame(2.85, above(start, .31), start),
    makeFrame(3.45, start, start),
    makeFrame(3.85, start, start, 1),
  ];
  const phases = [
    [0, "perceive", `Shape classifier detected a ${label}.`],
    [1.2, "plan", taskId === "sort" ? `Policy selected tray ${tray.label} for the ${label}.` : "Policy selected pick, lift, and place targets."],
    [2.2, "act", "Joint controller moves the gripper to the part."],
  ];
  let liftTime = 3.85;
  let from = start;

  if (taskId === "recover") {
    frames.push(
      makeFrame(4.4, above(start, .36), above(start, .36), 1),
      makeFrame(4.85, above(start, .38), slip, 0),
      makeFrame(5.95, above(start, .38), slip),
      makeFrame(6.45, above(slip, .28), slip),
      makeFrame(6.95, slip, slip),
      makeFrame(7.3, slip, slip, 1),
    );
    phases.push(
      [3.85, "act", "First lift begins."],
      [4.63, "feedback", "Grip sensor detects the part slipping."],
      [4.85, "plan", "Policy updates the pickup point and retries."],
      [5.95, "act", "Joint controller moves to the new pickup point."],
    );
    liftTime = 7.3;
    from = slip;
  }

  const carryHeight = 1.14;
  const lift = above(from, carryHeight - from[1]);
  const overGoal = above(goal, carryHeight - goal[1]);
  frames.push(
    makeFrame(liftTime + .82, lift, lift, 1),
    makeFrame(liftTime + 1.78, overGoal, overGoal, 1),
    makeFrame(liftTime + 2.43, goal, goal, 1),
    makeFrame(liftTime + 2.72, goal, goal),
    makeFrame(liftTime + 3.46, above(goal, .50), goal),
  );
  phases.push(
    [liftTime + .46, "act", "Gripper is closed. Moving the part to its target."],
    [liftTime + 2.72, "feedback", "Placement verified. The gripper released the part."],
  );

  return { taskId, task, goal, frames, phases, duration: frames.at(-1).time };
}

export function sample(sequence, time) {
  const { frames } = sequence;
  const index = frames.findIndex((frame) => time < frame.time);
  if (index < 0) return frames.at(-1);
  const from = frames[Math.max(0, index - 1)];
  const to = frames[index];
  const t = Math.max(0, (time - from.time) / (to.time - from.time));
  const smooth = t * t * (3 - 2 * t);
  const interpolate = (start, end) => start + (end - start) * smooth;
  return {
    hand: from.hand.map((value, axis) => interpolate(value, to.hand[axis])),
    part: from.part.map((value, axis) => interpolate(value, to.part[axis])),
    grip: interpolate(from.grip, to.grip),
  };
}
