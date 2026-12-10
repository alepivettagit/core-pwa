/**
 * Tipi TypeScript per il modulo Nutrizione / Scanner Cibo IA.
 */

export type FoodConfidence = 'high' | 'medium' | 'low';

export interface FoodMacros {
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  sugarG: number | null;
  fiberG: number | null;
}

export interface FoodAnalysisResult {
  name: string;
  brand?: string;
  servingDescription: string;
  kcal: number;
  kcalPer100g?: number;
  healthScore: number; // Intero da 1 a 10
  confidence: FoodConfidence;
  macros: FoodMacros;
  verdict: string;
  pros: string[];
  cons: string[];
}

export interface FoodScanEntry extends FoodAnalysisResult {
  id: string;
  dateISO: string;
  imageCount: number;
  createdAt: number;
}
