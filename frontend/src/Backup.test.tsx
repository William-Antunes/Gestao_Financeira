// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Backup } from './Backup.js';
import { fakeApi } from './fakeApi.js';

const baixados: string[] = [];
beforeEach(() => {
  baixados.length = 0;
  URL.createObjectURL = () => 'blob:falso';
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    baixados.push(this.download);
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const clicar = () => fireEvent.click(screen.getByRole('button', { name: 'Fazer backup' }));

describe('backup', () => {
  test('baixa o arquivo e lembra de guardá-lo em lugar seguro', async () => {
    fakeApi({ 'GET /api/export': [200, { version: 1 }] });
    render(<Backup onUnauthorized={() => {}} />);
    clicar();
    expect(await screen.findByText(/lugar seguro/)).toBeTruthy();
    expect(baixados).toHaveLength(1);
    expect(baixados[0]).toMatch(/^financeiro-backup-\d{4}-\d{2}-\d{2}\.json$/);
  });

  test('falha avisa e não baixa nada', async () => {
    fakeApi({ 'GET /api/export': [500, {}] });
    render(<Backup onUnauthorized={() => {}} />);
    clicar();
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível');
    expect(baixados).toHaveLength(0);
  });
});
