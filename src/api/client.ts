// import axios from "axios";

// export type HealthResponse = {
//   status: string;
// };

// export const apiClient = axios.create({
//   baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
//   timeout: 10_000,
//   headers: {
//     Accept: "application/json"
//   }
// });

// export async function getHealth(): Promise<HealthResponse> {
//   const response = await apiClient.get<HealthResponse>("/health/");
//   return response.data;
// }


import axios from "axios";

export type HealthResponse = {
  status: string;
};

// 1. ADDED THIS TYPE: Defines what a department item looks like coming from your backend database
export type DepartmentResponse = {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  image: string;
};

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://ismp-backend.onrender.com/api/v1/categories/",
  timeout: 60_000,
  headers: {
    Accept: "application/json"
  }
});

export async function getHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>("/health/");
  return response.data;
}

// 2. ADDED THIS FUNCTION: Fetches the data array from your server
export async function getDepartments(): Promise<DepartmentResponse[]> {
  // If your endpoint is something like "/categories/" or "/incident-types/", replace "/categories/" below with that path string
  const response = await apiClient.get<DepartmentResponse[]>("/categories/"); 
  return response.data;
}