"use client";

import { useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from "react";
import DescribeMeal from "@/components/DescribeMeal";
import FoodSearch from "@/components/FoodSearch";
import { CameraIcon, SearchIcon, TextIcon } from "@/components/icons";
import PhotoMeal from "@/components/PhotoMeal";
import { MEALS, MEAL_LABELS, type AiSource, type Meal, type NutritionItem } from "@/lib/types";

export type AddFoodPanelHandle = { focus: () => void };

type Props = {
  ref?: Ref<AddFoodPanelHandle>;
  meal: Meal;
  onMealChange: (meal: Meal) => void;
  onQuickAdd: (foodId: string) => Promise<boolean>;
  onAddItems: (items: NutritionItem[], source: AiSource) => Promise<boolean>;
};

const TABS = [
  { id: "quick", label: "Quick add", Icon: SearchIcon },
  { id: "describe", label: "Describe", Icon: TextIcon },
  { id: "photo", label: "Photo", Icon: CameraIcon },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function AddFoodPanel({ ref, meal, onMealChange, onQuickAdd, onAddItems }: Props) {
  const [active, setActive] = useState<TabId>("quick");
  // The Describe text lives here so Quick add can hand it a search that found nothing.
  const [description, setDescription] = useState("");
  const section = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useImperativeHandle(ref, () => ({
    focus() {
      section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      tabRefs.current[TABS.findIndex((tab) => tab.id === active)]?.focus({ preventScroll: true });
    },
  }));

  // Arrow keys move between tabs, following the ARIA tabs pattern.
  function onTabKeyDown(event: KeyboardEvent, index: number) {
    const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!offset) return;
    event.preventDefault();
    const next = (index + offset + TABS.length) % TABS.length;
    setActive(TABS[next].id);
    tabRefs.current[next]?.focus();
  }

  function describeInstead(query: string) {
    setDescription(query);
    setActive("describe");
    tabRefs.current[1]?.focus();
  }

  const mealLabel = MEAL_LABELS[meal];

  return (
    <section
      ref={section}
      aria-labelledby="add-food-heading"
      className="animate-fade-up stagger-1 scroll-mt-32 md:scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface lg:sticky lg:top-24"
    >
      <div className="px-4 pt-5 sm:px-5">
        <h2 id="add-food-heading" className="font-display text-xl font-bold tracking-tight">
          Add food
        </h2>

        <fieldset className="mt-4">
          <legend className="mb-2 text-sm text-muted">Add to</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {MEALS.map((option) => (
              <label key={option} className="relative">
                <input
                  type="radio"
                  name="meal"
                  value={option}
                  checked={meal === option}
                  onChange={() => onMealChange(option)}
                  className="peer sr-only"
                />
                <span className="block cursor-pointer rounded-lg border border-line px-1 py-2 text-center text-sm font-medium text-muted transition-colors peer-checked:border-basil peer-checked:bg-basil-tint peer-checked:text-basil-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basil hover:text-ink">
                  {MEAL_LABELS[option]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div role="tablist" aria-label="Ways to add food" className="mt-5 flex border-b border-line">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={active === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={active === tab.id ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={`-mb-px flex flex-1 items-center justify-center gap-2 border-b-2 px-2 py-3 text-sm font-semibold transition-colors ${
                active === tab.id ? "border-basil text-basil-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <tab.Icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Panels stay mounted while hidden, so switching tabs keeps a pending lookup or review. */}
      {/* animate-expand replays each time a panel is shown (it leaves display: none). */}
      <div role="tabpanel" id="panel-quick" aria-labelledby="tab-quick" hidden={active !== "quick"} className="animate-expand">
        <FoodSearch mealLabel={mealLabel} onAdd={onQuickAdd} onDescribe={describeInstead} />
      </div>
      <div role="tabpanel" id="panel-describe" aria-labelledby="tab-describe" hidden={active !== "describe"} className="animate-expand">
        <DescribeMeal
          text={description}
          onTextChange={setDescription}
          mealLabel={mealLabel}
          onAddItems={(items) => onAddItems(items, "ai-text")}
        />
      </div>
      <div role="tabpanel" id="panel-photo" aria-labelledby="tab-photo" hidden={active !== "photo"} className="animate-expand">
        <PhotoMeal mealLabel={mealLabel} onAddItems={(items) => onAddItems(items, "ai-photo")} />
      </div>
    </section>
  );
}
