require("dotenv").config();

const prisma = require("../config/prisma");
const repository = require("./repository");
const {
  notifyIncidentOpened,
  notifyIncidentRecovered,
} = require("./notifier");
const { advanceState } = require("./stateEngine");

const thresholds = { failureThreshold: 3, successThreshold: 2 };
const outcomes = [false, false, false, true, true];

async function demonstrateStateEngine() {
  let state;
  for (const succeeded of outcomes) {
    state = advanceState(state, { succeeded }, thresholds);
    console.log(
      `${succeeded ? "success" : "failure"} -> ${state.state}` +
        (state.transition
          ? ` (${state.transition.previousState} -> ${state.transition.currentState})`
          : ""),
    );
  }
}

async function simulateItem(itemId, action) {
  if (!/^\d+$/.test(itemId) || !["down", "up"].includes(action)) {
    throw new Error(
      "Usage: npm run infra:simulate -- <monitored-item-id> <down|up>",
    );
  }

  const item = await repository.getItemForSimulation(itemId);
  if (!item) throw new Error(`Monitored item ${itemId} was not found`);

  const outcome = action === "up";
  const count = outcome ? item.success_threshold : item.failure_threshold;
  console.log(
    `[Infrastructure simulation] ${item.target_name} / ${item.name}: ${action} (${count} checks)`,
  );

  for (let index = 0; index < count; index += 1) {
    const updatedState = await repository.recordCheck(
      item,
      {
        succeeded: outcome,
        latencyMs: 1,
        observedValue: { simulated: true },
        error: outcome ? undefined : "Simulated failure",
      },
    );
    if (updatedState.transition) {
      console.log(
        `[Infrastructure simulation] ${updatedState.transition.previousState} -> ${updatedState.transition.currentState}`,
      );
    }
    if (updatedState.incidentEvent?.type === "opened") {
      await notifyIncidentOpened(updatedState.incidentEvent.incident);
    } else if (updatedState.incidentEvent?.type === "recovered") {
      await notifyIncidentRecovered(updatedState.incidentEvent.incident);
    }
  }
}

async function main() {
  try {
    if (process.argv.length === 2) {
      await demonstrateStateEngine();
    } else {
      await simulateItem(process.argv[2], process.argv[3]);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("[Infrastructure simulation failed]:", error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  demonstrateStateEngine,
  simulateItem,
};
