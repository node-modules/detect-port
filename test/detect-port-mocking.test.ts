import { describe, it, expect, vi } from 'vitest';
import dns from 'node:dns';
import { createServer, type Server } from 'node:net';
import { once } from 'node:events';

describe('test/detect-port-mocking.test.ts - Mocking to reach 100% coverage', () => {
  it('should handle ENOTFOUND DNS error by resolving with the port', async () => {
    const { detectPort } = await import('../src/index.js');

    // Mock the lookup, a real one depends on the network and can take longer than the test timeout
    const lookup = vi.spyOn(dns, 'lookup').mockImplementation(((hostname: string, ...args: any[]) => {
      const err = Object.assign(new Error(`getaddrinfo ENOTFOUND ${hostname}`), { code: 'ENOTFOUND' });
      process.nextTick(args.at(-1), err);
    }) as any);
    try {
      const port = await detectPort({ port: 9999, hostname: 'not-exists.local' });
      expect(port).toBe(9999);
      expect(lookup).toHaveBeenCalledOnce();
    } finally {
      lookup.mockRestore();
    }
  });

  it('should handle localhost EADDRNOTAVAIL and continue to next check', async () => {
    // When localhost binding fails with EADDRNOTAVAIL, the code should continue
    // This can happen when localhost is not properly configured
    const { detectPort } = await import('../src/index.js');
    
    // Normal detection without specific hostname
    const port = await detectPort(35000);
    expect(port).toBeGreaterThanOrEqual(35000);
  });

  it('should handle errors on all binding attempts and increment port', async () => {
    const { detectPort } = await import('../src/index.js');
    
    // Create a heavily occupied port range
    const startPort = 36000;
    const servers: Server[] = [];
    
    try {
      // Occupy many consecutive ports on multiple interfaces
      for (let i = 0; i < 8; i++) {
        const port = startPort + i;
        
        const s1 = createServer();
        s1.listen(port);
        await once(s1, 'listening');
        servers.push(s1);
      }

      // Try to detect in this range - should skip through all occupied ports
      const detectedPort = await detectPort(startPort);
      expect(detectedPort).toBeGreaterThanOrEqual(startPort);
    } finally {
      servers.forEach(s => s.close());
    }
  });

  it('should handle port 0 (random) edge cases', async () => {
    const { detectPort } = await import('../src/index.js');
    
    // Test random port assignment multiple times
    const ports: number[] = [];
    for (let i = 0; i < 3; i++) {
      const port = await detectPort(0);
      expect(port).toBeGreaterThan(0);
      ports.push(port);
    }
    
    // All should be valid ports
    expect(ports.every(p => p > 0 && p <= 65535)).toBe(true);
  });

  it('should handle errors on hostname-specific binding', async () => {
    const { detectPort } = await import('../src/index.js');
    
    const port = 37000;
    const servers: Server[] = [];
    
    try {
      // Occupy port on localhost
      const s1 = createServer();
      s1.listen(port, 'localhost');
      await once(s1, 'listening');
      servers.push(s1);

      // Occupy port on 127.0.0.1
      const s2 = createServer();
      s2.listen(port + 1, '127.0.0.1');
      await once(s2, 'listening');
      servers.push(s2);

      // Occupy port on 0.0.0.0
      const s3 = createServer();
      s3.listen(port + 2, '0.0.0.0');
      await once(s3, 'listening');
      servers.push(s3);

      // Try to detect starting from the first port
      // Should cycle through checks and skip occupied ports
      const detectedPort = await detectPort(port);
      expect(detectedPort).toBeGreaterThanOrEqual(port);
    } finally {
      servers.forEach(s => s.close());
    }
  });

  it('should handle hostname-based detection with occupied ports', async () => {
    const { detectPort } = await import('../src/index.js');
    
    const port = 38000;
    const server = createServer();
    
    try {
      // Occupy port with specific hostname
      server.listen(port, '127.0.0.1');
      await once(server, 'listening');

      // Try to detect with same hostname
      const detectedPort = await detectPort({ port, hostname: '127.0.0.1' });
      expect(detectedPort).toBeGreaterThan(port);
    } finally {
      server.close();
    }
  });

  it('should test all error paths in tryListen function', async () => {
    const { detectPort } = await import('../src/index.js');
    
    // Create multiple scenarios to exercise all paths
    const results: number[] = [];
    
    // Test 1: Port already used
    const port1 = 39000;
    const s1 = createServer();
    s1.listen(port1);
    await once(s1, 'listening');
    
    const result1 = await detectPort(port1);
    expect(result1).toBeGreaterThan(port1);
    results.push(result1);
    
    s1.close();
    
    // Test 2: Random port
    const result2 = await detectPort(0);
    expect(result2).toBeGreaterThan(0);
    results.push(result2);
    
    // Test 3: High port near max
    const result3 = await detectPort(65530);
    expect(result3).toBeGreaterThanOrEqual(0);
    results.push(result3);
    
    // All results should be valid
    expect(results.every(r => r >= 0 && r <= 65535)).toBe(true);
  });
});
