export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  brand: string;
  price: number;
  sizes: string[];
  colors: string[];
  fabric: { tipo?: string; composicion?: string };
  fit: string;
  image_url: string;
  model_3d_url: string;
  stock: number;
}

export interface Avatar {
  id: number | string;
  token: string;
  measurements: Record<string, number | string>;
  mesh_url: string;
  display_mode: string;
  version: number;
}

export interface SizeRecommendation {
  recommended_size: string;
  confidence: number;
  reasons: string[];
}

export interface FitZone {
  zone: string;
  rating: string;
  detail: string;
}

export interface TryOnResult {
  product_id: number;
  size_recommendation: SizeRecommendation;
  fit_analysis: FitZone[];
  comfort_score: number;
  simulation_params: Record<string, unknown>;
}

export interface CartItem {
  id: number | string;
  product: Product;
  size: string;
  color: string;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  total: number;
}

export interface Order {
  id: number | string;
  total: number;
  status: string;
  return_prediction: { risk: string; confidence: number; reasons: string[] };
  created_at: string;
  items: { product: Product; size: string; quantity: number; unit_price: number }[];
}
