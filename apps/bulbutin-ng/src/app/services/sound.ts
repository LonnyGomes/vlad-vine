/**
 * A short sound effect that plays the moment it is asked to.
 *
 * It goes through Web Audio because iPhones then keep it quiet when the phone is set to silent,
 * which they do not do for audio and video elements.
 */
export class Sound {
  private context?: AudioContext;
  private file?: Promise<ArrayBuffer>;
  private buffer?: AudioBuffer;

  constructor(private readonly url: string) {}

  /** Downloads it ahead of time. */
  prepare() {
    this.file ??= fetch(this.url).then((response) =>
      response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText)),
    );
    this.file.catch(() => (this.file = undefined));
  }

  /** Call this from a click. Browsers keep audio off until the visitor does something. */
  async play() {
    try {
      this.context ??= new AudioContext();
      const { context } = this;
      // Also wakes it after a phone call or a locked screen. Fails if the page closes meanwhile.
      if (context.state !== 'running') context.resume().catch(() => {});
      if (!this.buffer) {
        this.prepare();
        this.buffer = await context.decodeAudioData(await this.file!);
      }
      const source = context.createBufferSource();
      source.buffer = this.buffer;
      source.connect(context.destination);
      source.start();
    } catch {
      // Nothing depends on the sound.
    }
  }

  close() {
    void this.context?.close();
    this.context = undefined;
  }
}
