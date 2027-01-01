import { Sound } from './sound';

describe('Sound', () => {
  let context: jasmine.SpyObj<AudioContext>;
  let source: jasmine.SpyObj<AudioBufferSourceNode>;
  let created: jasmine.Spy;

  beforeEach(() => {
    source = jasmine.createSpyObj('AudioBufferSourceNode', ['connect', 'start']);
    context = jasmine.createSpyObj(
      'AudioContext',
      ['resume', 'decodeAudioData', 'createBufferSource', 'close'],
      { state: 'suspended' },
    );
    context.decodeAudioData.and.resolveTo({} as AudioBuffer);
    context.resume.and.rejectWith(new DOMException('', 'InvalidStateError'));
    context.createBufferSource.and.returnValue(source);
    created = spyOn(window, 'AudioContext').and.returnValue(context);
    spyOn(window, 'fetch').and.callFake(async () => new Response(new Blob()));
  });

  it('downloads ahead of time without touching the audio device', () => {
    new Sound('press.wav').prepare();
    expect(window.fetch).toHaveBeenCalledOnceWith('press.wav');
    expect(created).not.toHaveBeenCalled();
  });

  it('opens the device and decodes as the press begins, and plays with the click', async () => {
    const sound = new Sound('press.wav');
    await sound.wake().buffer;
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(source.start).not.toHaveBeenCalled();
    await sound.play();
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(source.start).toHaveBeenCalledTimes(1);
  });

  it('downloads and decodes once, however often it plays', async () => {
    const sound = new Sound('press.wav');
    sound.prepare();
    await sound.play();
    await sound.play();
    expect(window.fetch).toHaveBeenCalledTimes(1);
    expect(created).toHaveBeenCalledTimes(1);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(context.resume).toHaveBeenCalled();
    expect(source.start).toHaveBeenCalledTimes(2);
  });

  it('stays quiet when the file is missing, and tries again next time', async () => {
    const sound = new Sound('press.wav');
    (window.fetch as jasmine.Spy).and.callFake(async () => new Response('', { status: 404 }));
    await sound.play();
    expect(source.start).not.toHaveBeenCalled();

    (window.fetch as jasmine.Spy).and.callFake(async () => new Response(new Blob()));
    await sound.play();
    expect(source.start).toHaveBeenCalledTimes(1);
  });
});
