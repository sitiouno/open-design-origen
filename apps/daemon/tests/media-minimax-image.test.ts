import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TEST_IMAGE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43]);
const execFileMock = vi.fn();

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    execFile: execFileMock,
  };
});

const { generateMedia } = await import('../src/media.js');

describe('MiniMax image generation via official CLI', () => {
  let root: string;
  let projectRoot: string;
  let projectsRoot: string;

  beforeEach(async () => {
    execFileMock.mockReset();
    root = await mkdtemp(path.join(tmpdir(), 'od-minimax-image-'));
    projectRoot = path.join(root, 'project-root');
    projectsRoot = path.join(projectRoot, '.od', 'projects');
    await mkdir(projectsRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('renders image-01 through mmx image generate and stores the bytes', async () => {
    execFileMock.mockImplementation((_file: string, args: string[], _options: unknown, callback: Function) => {
      const outIndex = args.indexOf('--out');
      expect(outIndex).toBeGreaterThan(0);
      const outPath = args[outIndex + 1];
      expect(outPath).toBeTruthy();
      expect(args).toContain('--prompt');
      expect(args).toContain('A premium emerald business AI icon.');
      expect(args).toContain('--aspect-ratio');
      expect(args).toContain('16:9');
      void mkdir(path.dirname(outPath!), { recursive: true })
        .then(() => import('node:fs/promises'))
        .then((fs) => fs.writeFile(outPath!, TEST_IMAGE_BYTES))
        .then(() => callback(null, '{"ok":true}', ''));
    });

    const result = await generateMedia({
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'image',
      model: 'minimax-image-01',
      prompt: 'A premium emerald business AI icon.',
      aspect: '16:9',
      output: 'mmx-image.jpg',
    });

    expect(execFileMock).toHaveBeenCalledTimes(1);
    expect(execFileMock.mock.calls[0]?.[0]).toBe('mmx');
    expect(result.providerId).toBe('minimax');
    expect(result.providerNote).toContain('minimax/image-01');
    expect(result.providerNote).toContain('mmx CLI');

    const bytes = await readFile(path.join(projectsRoot, 'project-1', 'mmx-image.jpg'));
    expect(bytes.equals(TEST_IMAGE_BYTES)).toBe(true);
  });
});
