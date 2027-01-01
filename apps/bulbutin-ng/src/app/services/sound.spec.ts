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
    new Sound('shake.mp3').prepare();
    expect(window.fetch).toHaveBeenCalledOnceWith('shake.mp3');
    expect(created).not.toHaveBeenCalled();
  });

  it('downloads and decodes once, however often it plays', async () => {
    const sound = new Sound('shake.mp3');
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
    const sound = new Sound('shake.mp3');
    (window.fetch as jasmine.Spy).and.callFake(async () => new Response('', { status: 404 }));
    await sound.play();
    expect(source.start).not.toHaveBeenCalled();

    (window.fetch as jasmine.Spy).and.callFake(async () => new Response(new Blob()));
    await sound.play();
    expect(source.start).toHaveBeenCalledTimes(1);
  });
});
