/**
 * Fetches the list of services from the backend.
 * @returns {Promise<Array<{name: string, localUrl: string, externalUrl: string, port: number}>>}
 */
export async function fetchServices() {
  const response = await fetch("/api/services");

  if (!response.ok) {
    throw new Error(`Failed to fetch services: ${response.status}`);
  }

  return response.json();
}
