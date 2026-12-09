// Run with `npm test` (Node's built-in test runner; Node strips the types).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { UserProfile } from "./profile.ts";
import {
  UnderageError,
  addWeeks,
  bmiCategory,
  calculateBmi,
  calculateBmr,
  calculateMacros,
  calculateTargets,
  calculateTdee,
  calorieTarget,
  katchMcArdle,
  mifflinStJeor,
  recalculateTargets,
  waterTarget,
  weeklyWeightChange,
  weeksToTarget,
} from "./targets.ts";

/** 30-year-old man, 80 kg, 180 cm, moderately active, losing weight at a moderate pace. */
function profile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    age: 30,
    sex: "male",
    units: "metric",
    weightKg: 80,
    heightCm: 180,
    targetWeightKg: null,
    bodyFatPercent: null,
    activityLevel: "moderate",
    trainingDaysPerWeek: 4,
    trainingType: "mixed",
    goal: "lose",
    pace: "moderate",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const JAN_1 = new Date(2026, 0, 1);

describe("BMR", () => {
  test("Mifflin-St Jeor for men: 10×kg + 6.25×cm − 5×age + 5", () => {
    assert.equal(mifflinStJeor("male", 80, 180, 30), 1780);
  });

  test("Mifflin-St Jeor for women: 10×kg + 6.25×cm − 5×age − 161", () => {
    assert.equal(mifflinStJeor("female", 60, 165, 25), 1345.25);
  });

  test("Katch-McArdle: 370 + 21.6 × lean mass", () => {
    // 80 kg at 20% body fat is 64 kg lean.
    assert.ok(Math.abs(katchMcArdle(80, 20) - 1752.4) < 1e-9);
  });

  test("uses Katch-McArdle only when body fat is given", () => {
    assert.equal(calculateBmr(profile()).formula, "mifflin-st-jeor");
    const withBodyFat = calculateBmr(profile({ bodyFatPercent: 20 }));
    assert.equal(withBodyFat.formula, "katch-mcardle");
    assert.ok(Math.abs(withBodyFat.bmr - 1752.4) < 1e-9);
  });
});

describe("TDEE and calorie target", () => {
  test("TDEE is BMR × activity multiplier", () => {
    assert.ok(Math.abs(calculateTdee(1780, "moderate") - 2759) < 1e-9);
    assert.ok(Math.abs(calculateTdee(1000, "athlete") - 1900) < 1e-9);
  });

  test("applies the goal and pace percentage", () => {
    const cases: [UserProfile["goal"], UserProfile["pace"], number][] = [
      ["lose", "gentle", 1800],
      ["lose", "aggressive", 1500],
      ["shred", "gentle", 1700],
      ["maintain", "aggressive", 2000],
      ["lean-bulk", "moderate", 2200],
      ["bulk", "aggressive", 2400],
    ];
    for (const [goal, pace, expected] of cases) {
      const { calories, floorApplied } = calorieTarget(2000, 1400, "male", goal, pace);
      assert.ok(Math.abs(calories - expected) < 1e-9, `${goal}/${pace}`);
      assert.equal(floorApplied, false);
    }
  });

  test("never goes below the sex-specific minimum", () => {
    const result = calorieTarget(1400, 1000, "female", "lose", "aggressive");
    assert.deepEqual(result, { calories: 1200, floor: 1200, floorApplied: true });
    assert.equal(calorieTarget(1800, 1300, "male", "lose", "aggressive").calories, 1500);
  });

  test("never goes below BMR when BMR is higher than the minimum", () => {
    const result = calorieTarget(2400, 1900, "male", "shred", "aggressive");
    assert.deepEqual(result, { calories: 1900, floor: 1900, floorApplied: true });
  });
});

describe("macros", () => {
  test("protein by bodyweight, fat at 25% of calories, carbs from the rest", () => {
    const { macros, fatMinimumApplied } = calculateMacros(2207, 80, "lose");
    assert.equal(macros.protein.grams, 144); // 1.8 g × 80 kg
    assert.equal(macros.fat.grams, 61); // 2,207 × 25% ÷ 9
    assert.equal(macros.carbs.grams, 271); // (2,207 − 576 − 549) ÷ 4
    assert.equal(fatMinimumApplied, false);
    assert.equal(macros.protein.calories, 576);
    assert.equal(macros.fat.calories, 549);
  });

  test("protein per kg follows the goal", () => {
    assert.equal(calculateMacros(2500, 70, "shred").macros.protein.grams, 154); // 2.2
    assert.equal(calculateMacros(2500, 70, "maintain").macros.protein.grams, 112); // 1.6
    assert.equal(calculateMacros(2500, 70, "bulk").macros.protein.grams, 140); // 2.0
  });

  test("fat never drops below 0.6 g/kg, and carbs never go negative", () => {
    const { macros, fatMinimumApplied } = calculateMacros(1200, 100, "shred");
    assert.equal(fatMinimumApplied, true);
    assert.equal(macros.fat.grams, 60);
    assert.equal(macros.carbs.grams, 0);
  });
});

describe("water, weight change and goal date", () => {
  test("water is 35 ml/kg plus 500 ml on training days", () => {
    assert.deepEqual(waterTarget(80), { restDayMl: 2800, trainingDayMl: 3300 });
    assert.deepEqual(waterTarget(63), { restDayMl: 2200, trainingDayMl: 2700 }); // 2,205 rounds to 2,200
  });

  test("7,700 kcal is about 1 kg", () => {
    assert.equal(weeklyWeightChange(-1100), -1);
    assert.equal(weeklyWeightChange(550), 0.5);
  });

  test("weeks to target rounds up, and only counts progress in the right direction", () => {
    assert.equal(weeksToTarget(80, 75, -0.5), 10);
    assert.equal(weeksToTarget(80, 74, -0.5), 12);
    assert.equal(weeksToTarget(80, 85, -0.5), null); // losing, but target is higher
    assert.equal(weeksToTarget(80, null, -0.5), null);
    assert.equal(weeksToTarget(80, 75, 0), null);
    assert.equal(weeksToTarget(60, 90, 0.05), null); // over ten years
  });

  test("addWeeks counts calendar days in local time", () => {
    assert.equal(addWeeks(JAN_1, 10), "2026-03-12");
    assert.equal(addWeeks(new Date(2026, 11, 25), 1), "2027-01-01");
  });
});

describe("BMI", () => {
  test("weight ÷ height², to one decimal", () => {
    assert.equal(calculateBmi(80, 180), 24.7);
    assert.equal(calculateBmi(100, 175), 32.7);
  });

  test("categories", () => {
    assert.equal(bmiCategory(18.4), "Underweight");
    assert.equal(bmiCategory(18.5), "Healthy weight");
    assert.equal(bmiCategory(25), "Overweight");
    assert.equal(bmiCategory(30), "Obesity");
  });
});

describe("calculateTargets", () => {
  test("puts it all together", () => {
    const targets = calculateTargets(profile({ targetWeightKg: 75 }), JAN_1);
    assert.equal(targets.bmr, 1780);
    assert.equal(targets.bmrFormula, "mifflin-st-jeor");
    assert.equal(targets.tdee, 2759);
    assert.equal(targets.adjustment, -0.2);
    assert.equal(targets.calories, 2207);
    assert.equal(targets.floorApplied, false);
    assert.equal(targets.macros.protein.grams, 144);
    assert.equal(targets.weeklyChangeKg, -0.5);
    assert.equal(targets.weeksToGoal, 10);
    assert.equal(targets.goalDate, "2026-03-12");
    assert.equal(targets.bmi, 24.7);
    assert.equal(targets.bmiCategory, "Healthy weight");
  });

  test("maintain has no weekly change and no goal date", () => {
    const targets = calculateTargets(profile({ goal: "maintain", targetWeightKg: 75 }), JAN_1);
    assert.equal(targets.calories, targets.tdee);
    assert.equal(targets.weeklyChangeKg, 0);
    assert.equal(targets.goalDate, null);
  });

  test("flags the safety floor", () => {
    // 60-year-old woman, 50 kg, 150 cm, sedentary: BMR 976.5, TDEE 1,171.8.
    const targets = calculateTargets(
      profile({ sex: "female", age: 60, weightKg: 50, heightCm: 150, activityLevel: "sedentary", pace: "aggressive" }),
      JAN_1,
    );
    assert.equal(targets.calories, 1200);
    assert.equal(targets.floorApplied, true);
  });

  test("refuses to calculate for under-18s", () => {
    assert.throws(() => calculateTargets(profile({ age: 17 })), UnderageError);
  });

  test("recalculateTargets reflects a new weight", () => {
    const before = calculateTargets(profile(), JAN_1);
    const after = recalculateTargets(profile({ weightKg: 76 }), JAN_1);
    assert.ok(after.calories < before.calories);
    assert.equal(after.macros.protein.grams, 137); // 1.8 × 76 = 136.8
  });
});
