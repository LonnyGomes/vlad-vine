/**
 * A short sound effect for a button.
 *
 * It goes through Web Audio because that plays without delay, and because iPhones then keep it
 * quiet when the phone is set to silent, which they do not do for audio and video elements.
 */
export class Sound {
  private context?: AudioContext;
  private file?: Promise<ArrayBuffer>;
  private buffer?: Promise<AudioBuffer>;

  constructor(private readonly url: string) {}

  /** Downloads it ahead of time. */
  prepare() {
    this.file ??= fetch(this.url).then((response) =>
      response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText)),
    );
    this.file.catch(() => (this.file = undefined));
    return this.file;
  }

  /** Opens the audio device, which can take a moment. Call it as a finger or mouse goes down. */
  wake() {
    const context = (this.context ??= new AudioContext());
    this.buffer ??= this.prepare().then((file) => context.decodeAudioData(file));
    this.buffer.catch(() => (this.buffer = undefined));
    return { context, buffer: this.buffer };
  }

  /** Call it from a click. Browsers keep audio off until the visitor does something. */
  async play() {
    try {
      const { context, buffer } = this.wake();
      // Also wakes it after a phone call or a locked screen. Fails if the page closes meanwhile.
      if (context.state !== 'running') context.resume().catch(() => {});
      const source = context.createBufferSource();
      source.buffer = await buffer;
      source.connect(context.destination);
      source.start();
    } catch {
      // Nothing depends on the sound.
    }
  }

  close() {
    void this.context?.close();
    this.context = undefined;
    this.buffer = undefined;
  }
}
