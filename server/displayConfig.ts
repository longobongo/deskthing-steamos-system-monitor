// The settings sent to the Car Thing and the browser preview. Neither signs in to Claude, so sign-in details stay here.
export function displayConfig<T extends { claudeSessionKey: string; claudeCredPath: string }>(cfg: T): Omit<T, 'claudeSessionKey' | 'claudeCredPath'> {
  const { claudeSessionKey, claudeCredPath, ...safe } = cfg
  return safe
}
