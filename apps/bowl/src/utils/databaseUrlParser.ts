import { DatabaseType, ConnectionFormData, DEFAULT_PORTS } from '../types/database';

export function parseDatabaseUrl(url: string): Partial<ConnectionFormData> | null {
  try {
    // Remove trailing slashes and spaces
    url = url.trim().replace(/\/+$/, '');

    // Separate base URL from query parameters
    const [baseUrl, queryString] = url.split('?');
    const hasSSL = queryString ? (
      queryString.includes('ssl=true') || 
      queryString.includes('sslmode=require') ||
      queryString.includes('sslmode=prefer')
    ) : false;

    // PostgreSQL: postgresql://username:password@host:port/database
    // MySQL: mysql://username:password@host:port/database
    // MongoDB: mongodb://username:password@host:port/database
    // Redis: redis://username:password@host:port/database
    // SQLite: sqlite:///path/to/database.db or sqlite:///:memory:

    const patterns = {
      postgresql: /^postgres(?:ql)?:\/\/(?:([^:]+):([^@]+)@)?([^:\/]+)(?::(\d+))?(?:\/([^?]+))?$/i,
      mysql: /^mysql:\/\/(?:([^:]+):([^@]+)@)?([^:\/]+)(?::(\d+))?(?:\/([^?]+))?$/i,
      mongodb: /^mongodb(?:\+srv)?:\/\/(?:([^:]+):([^@]+)@)?([^:\/]+)(?::(\d+))?(?:\/([^?]+))?$/i,
      redis: /^redis:\/\/(?:([^:]+):([^@]+)@)?([^:\/]+)(?::(\d+))?(?:\/(\d+))?$/i,
      sqlite: /^sqlite:\/\/(.+)$/i
    };

    for (const [dbType, pattern] of Object.entries(patterns)) {
      const match = baseUrl.match(pattern);
      if (match) {
        const type = dbType as DatabaseType;

        if (type === 'sqlite') {
          return {
            type,
            database: match[1] || '',
            url
          };
        }

        const [, username, password, host, port, database] = match;

        return {
          type,
          username: username || '',
          password: password || '',
          host: host || 'localhost',
          port: port || DEFAULT_PORTS[type].toString(),
          database: database || '',
          url,
          ssl: hasSSL
        };
      }
    }

    // If no pattern matches, try to detect type from common formats
    if (baseUrl.includes('@')) {
      // Format: username:password@host:port/database
      const parts = baseUrl.split('@');
      if (parts.length === 2) {
        const [userInfo, hostInfo] = parts;
        const [username, password] = userInfo.split(':');
        const [hostPort, database] = hostInfo.split('/');
        const [host, port] = hostPort.split(':');

        return {
          type: 'postgresql', // Default to PostgreSQL
          username: username || '',
          password: password || '',
          host: host || 'localhost',
          port: port || '5432',
          database: database || '',
          url: `postgresql://${url}`,
          ssl: hasSSL
        };
      }
    }

    return null;
  } catch (error) {
    console.error('Error parsing database URL:', error);
    return null;
  }
}

export function buildDatabaseUrl(formData: Partial<ConnectionFormData> | {
  type: DatabaseType;
  username?: string;
  password?: string;
  host?: string;
  port?: string | number;
  database?: string;
  ssl?: boolean;
}): string {
  const { type, username, password, host, database, ssl } = formData;
  const port = formData.port?.toString();

  if (type === 'sqlite') {
    return database ? `sqlite://${database}` : 'sqlite://:memory:';
  }

  let url = `${type}://`;

  if (username) {
    url += username;
    if (password) {
      url += `:${password}`;
    }
    url += '@';
  }

  url += host || 'localhost';

  if (port && port !== DEFAULT_PORTS[type as DatabaseType].toString()) {
    url += `:${port}`;
  }

  if (database) {
    url += `/${database}`;
  }

  if (ssl) {
    url += '?ssl=true';
  }

  return url;
}