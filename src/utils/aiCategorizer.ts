/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import { CATEGORIES } from '../constants.ts';
import { CategoryName } from '../types.ts';

const promptPrefix =
  'Categorize this household item into exactly one of these categories: Dairy, Grocery, Beverages, Snacks, Cleaning, Personal Care, Household, Vegetables, Transport (Fuel), Clothing, Medical, or Custom. Return ONLY the category name, nothing else.';

export async function getCategoryForItem(itemName: string): Promise<CategoryName> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('VITE_GEMINI_API_KEY is not configured.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: `${promptPrefix}\nItem: ${itemName}`,
  });

  const categoryName = response.text?.trim();
  const category = CATEGORIES.find((candidate) => candidate === categoryName);
  if (!category) {
    throw new Error(`Gemini returned an unsupported category: ${categoryName || '(empty)'}`);
  }

  return category;
}
