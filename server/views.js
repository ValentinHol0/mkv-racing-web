// Допоміжні функції для маршрутів: пошук у сховищі та публічне представлення пілота.
import { licenseFor, tierLabel, safetyScore, liveServerState } from './logic.js';

/** Те, що бачить клієнт: без хешу пароля та службових полів. */
export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  callsign: u.callsign,
  email: u.email,
  steamId: u.steamId,
  rating: u.rating,
  license: licenseFor(u.rating).code,
  allowedClasses: licenseFor(u.rating).classes,
  tier: tierLabel(u.rating),
  safetyScore: safetyScore(u.incidents),
  selectedCarId: u.selectedCarId,
});

export function createLookups(store) {
  const activeSessions = (serverId) =>
    store.data.sessions.filter((s) => s.serverId === serverId && s.active).length;

  return {
    findCar: (id) => store.cars.find((c) => c.id === id),
    /** Сервер з «живим» станом: онлайн, пінг, вільні слоти з урахуванням активних сесій. */
    serverView: (id) => {
      const server = store.servers.find((s) => s.id === id);
      return server && liveServerState(server, activeSessions(server.id));
    },
    findUserByLogin: (login) => {
      const l = String(login ?? '').toLowerCase();
      return store.data.users.find(
        (u) => u.email.toLowerCase() === l || u.callsign.toLowerCase() === l
      );
    },
  };
}
