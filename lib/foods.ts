import type { Food } from "./types";

// Approximate values per serving, based on typical nutrition label and USDA figures.
export const FOODS: Food[] = [
  { id: "chicken-breast", name: "Chicken breast, cooked", servingSize: "100 g", calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { id: "white-rice", name: "White rice, cooked", servingSize: "1 cup (158 g)", calories: 205, protein: 4.3, carbs: 45, fat: 0.4 },
  { id: "brown-rice", name: "Brown rice, cooked", servingSize: "1 cup (195 g)", calories: 216, protein: 5, carbs: 45, fat: 1.8 },
  { id: "egg", name: "Egg, boiled", servingSize: "1 large (50 g)", calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3 },
  { id: "banana", name: "Banana", servingSize: "1 medium (118 g)", calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { id: "apple", name: "Apple", servingSize: "1 medium (182 g)", calories: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { id: "orange", name: "Orange", servingSize: "1 medium (131 g)", calories: 62, protein: 1.2, carbs: 15, fat: 0.2 },
  { id: "oats", name: "Oatmeal, cooked", servingSize: "1 cup (234 g)", calories: 154, protein: 6, carbs: 27, fat: 2.6 },
  { id: "whole-wheat-bread", name: "Whole wheat bread", servingSize: "1 slice (28 g)", calories: 69, protein: 3.6, carbs: 12, fat: 0.9 },
  { id: "white-bread", name: "White bread", servingSize: "1 slice (25 g)", calories: 66, protein: 2.2, carbs: 12, fat: 0.8 },
  { id: "pasta", name: "Pasta, cooked", servingSize: "1 cup (140 g)", calories: 221, protein: 8.1, carbs: 43, fat: 1.3 },
  { id: "potato", name: "Potato, baked", servingSize: "1 medium (173 g)", calories: 161, protein: 4.3, carbs: 37, fat: 0.2 },
  { id: "sweet-potato", name: "Sweet potato, baked", servingSize: "1 medium (114 g)", calories: 103, protein: 2.3, carbs: 24, fat: 0.2 },
  { id: "salmon", name: "Salmon, cooked", servingSize: "100 g", calories: 206, protein: 22, carbs: 0, fat: 12 },
  { id: "tuna", name: "Tuna, canned in water", servingSize: "100 g", calories: 116, protein: 26, carbs: 0, fat: 0.8 },
  { id: "ground-beef", name: "Ground beef, 85% lean, cooked", servingSize: "100 g", calories: 250, protein: 26, carbs: 0, fat: 15 },
  { id: "greek-yogurt", name: "Greek yogurt, plain nonfat", servingSize: "170 g", calories: 100, protein: 17, carbs: 6, fat: 0.7 },
  { id: "milk", name: "Milk, 2%", servingSize: "1 cup (244 g)", calories: 122, protein: 8.1, carbs: 12, fat: 4.8 },
  { id: "cheddar", name: "Cheddar cheese", servingSize: "1 slice (28 g)", calories: 113, protein: 7, carbs: 0.4, fat: 9.3 },
  { id: "peanut-butter", name: "Peanut butter", servingSize: "2 tbsp (32 g)", calories: 190, protein: 7, carbs: 7, fat: 16 },
  { id: "almonds", name: "Almonds", servingSize: "28 g", calories: 164, protein: 6, carbs: 6, fat: 14 },
  { id: "avocado", name: "Avocado", servingSize: "1/2 fruit (100 g)", calories: 160, protein: 2, carbs: 8.5, fat: 15 },
  { id: "broccoli", name: "Broccoli, cooked", servingSize: "1 cup (156 g)", calories: 55, protein: 3.7, carbs: 11, fat: 0.6 },
  { id: "black-beans", name: "Black beans, cooked", servingSize: "1 cup (172 g)", calories: 227, protein: 15, carbs: 41, fat: 0.9 },
];

export function findFood(id: string): Food | undefined {
  return FOODS.find((food) => food.id === id);
}
