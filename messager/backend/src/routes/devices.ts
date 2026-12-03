import { Router, type RequestHandler } from 'express';
import * as deviceService from '../services/deviceService.js';
import { asyncHandler, requireAuthContext } from '../utils/http.js';
import {
  claimBundleSchema,
  registerDeviceSchema,
  replenishPrekeysSchema,
  rotateSignedPrekeySchema,
} from '../validators/devices.js';
import { uuidSchema } from '../validators/users.js';

export function createDevicesRouter(
  requireAuth: RequestHandler,
  sensitiveLimiter: RequestHandler,
) {
  const router = Router();

  router.get(
    '/devices',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const devices = await deviceService.listOwnDevices(client, user.id);
      res.status(200).json({ devices });
    }),
  );

  router.post(
    '/devices/register',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const input = registerDeviceSchema.parse(req.body);
      const device = await deviceService.registerDevice(client, user.id, input);
      res.status(201).json({ device });
    }),
  );

  router.post(
    '/devices/claim-bundle',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { client } = requireAuthContext(req);
      const { targetUserId, skipDeviceIds } = claimBundleSchema.parse(req.body);
      const bundles = await deviceService.claimRecipientBundles(
        client,
        targetUserId,
        skipDeviceIds,
      );
      res.status(200).json({ bundles });
    }),
  );

  router.post(
    '/devices/:deviceId/prekeys',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const deviceId = uuidSchema.parse(req.params.deviceId);
      const { oneTimePrekeys } = replenishPrekeysSchema.parse(req.body);
      const result = await deviceService.replenishPrekeys(
        client,
        user.id,
        deviceId,
        oneTimePrekeys,
      );
      res.status(201).json(result);
    }),
  );

  router.post(
    '/devices/:deviceId/rotate-prekey',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const deviceId = uuidSchema.parse(req.params.deviceId);
      const { signedPrekeyPublic, signedPrekeySignature } =
        rotateSignedPrekeySchema.parse(req.body);
      const device = await deviceService.rotateSignedPrekey(
        client,
        user.id,
        deviceId,
        signedPrekeyPublic,
        signedPrekeySignature,
      );
      res.status(200).json({ device });
    }),
  );

  router.post(
    '/devices/:deviceId/revoke',
    requireAuth,
    sensitiveLimiter,
    asyncHandler(async (req, res) => {
      const { user, client } = requireAuthContext(req);
      const deviceId = uuidSchema.parse(req.params.deviceId);
      const device = await deviceService.revokeDevice(client, user.id, deviceId);
      res.status(200).json({ device });
    }),
  );

  return router;
}
