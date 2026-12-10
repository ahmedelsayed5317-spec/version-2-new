declare module "shaka-player/dist/shaka-player.compiled.js" {
  export type SupportType = Record<string, string[]>;

  const shaka: {
    polyfill: { installAll: () => void };
    Player: {
      isBrowserSupported: () => boolean;
    };
    media: {
      DrmEngine: {
        probeSupport: (promptsOkay?: boolean) => Promise<SupportType>;
      };
    };
  };

  export default shaka;
}
