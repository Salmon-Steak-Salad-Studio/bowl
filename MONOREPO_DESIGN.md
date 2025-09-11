# Monorepo Architecture Design

## Overview
Transform the current single-app project into a monorepo structure supporting multiple Tauri applications with shared UI components and design system.

## Monorepo Structure

```
bowl-monorepo/
├── apps/
│   ├── bowl/                    # Existing database management app
│   │   ├── src/                 # React app source
│   │   ├── src-tauri/           # Tauri backend
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   └── tsconfig.json
│   │
│   └── chopstick/               # New app (shared UI)
│       ├── src/                 # React app source
│       ├── src-tauri/           # Tauri backend
│       ├── package.json
│       ├── vite.config.ts
│       └── tsconfig.json
│
├── packages/
│   ├── ui/                      # Shared UI component library
│   │   ├── src/
│   │   │   ├── components/      # Reusable components
│   │   │   ├── hooks/           # Shared React hooks
│   │   │   ├── styles/          # Shared styles & themes
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── design-tokens/           # Design system tokens
│   │   ├── src/
│   │   │   ├── colors.ts
│   │   │   ├── typography.ts
│   │   │   ├── spacing.ts
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── utils/                   # Shared utilities
│   │   ├── src/
│   │   │   ├── formatters/
│   │   │   ├── validators/
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── tsconfig/                # Shared TypeScript configs
│       ├── base.json
│       ├── react.json
│       └── package.json
│
├── .github/                     # CI/CD workflows
│   └── workflows/
│       ├── ci.yml
│       └── release.yml
│
├── pnpm-workspace.yaml          # pnpm workspace configuration
├── turbo.json                   # Turborepo configuration
├── package.json                 # Root package.json
├── .gitignore
└── README.md
```

## Technology Stack

### Build Tools
- **pnpm workspaces**: Package management and linking
- **Turborepo**: Build orchestration and caching
- **Vite**: Build tool for all apps
- **TypeScript**: Type safety across packages

### Shared Libraries
- **@bowl-mono/ui**: Shared component library
- **@bowl-mono/design-tokens**: Design system constants
- **@bowl-mono/utils**: Shared utilities
- **@bowl-mono/tsconfig**: Shared TypeScript configurations

## Configuration Files

### Root `pnpm-workspace.yaml`
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

### Root `package.json`
```json
{
  "name": "bowl-monorepo",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "test": "turbo run test",
    "bowl:dev": "turbo run dev --filter=@apps/bowl",
    "chopstick:dev": "turbo run dev --filter=@apps/chopstick",
    "ui:build": "turbo run build --filter=@bowl-mono/ui"
  },
  "devDependencies": {
    "turbo": "latest",
    "prettier": "^3.0.0",
    "eslint": "^8.0.0"
  },
  "engines": {
    "node": ">=18.0.0",
    "pnpm": ">=8.0.0"
  }
}
```

### `turbo.json`
```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "dependsOn": ["^build"]
    },
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

### `packages/ui/package.json`
```json
{
  "name": "@bowl-mono/ui",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.mjs",
      "require": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./styles": "./src/styles/index.css"
  },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "lint": "eslint src/",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "@bowl-mono/design-tokens": "workspace:*"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "tsup": "^7.0.0",
    "typescript": "^5.0.0"
  }
}
```

## Migration Plan

### Phase 1: Setup Monorepo Structure
1. Create monorepo directory structure
2. Configure pnpm workspaces
3. Setup Turborepo
4. Create shared packages scaffolding

### Phase 2: Extract Shared Components
Components to extract to `@bowl-mono/ui`:
- Button
- Tabs
- StatusBar  
- TitleBar
- CommandMenu
- ThemeSwitcher
- All database layout components
- Common UI elements

### Phase 3: Extract Design System
Move to `@bowl-mono/design-tokens`:
- Color variables
- Typography settings
- Spacing scales
- Animation tokens
- Theme configurations

### Phase 4: Migrate Bowl App
1. Move current code to `apps/bowl`
2. Update imports to use shared packages
3. Adjust build configurations
4. Test functionality

### Phase 5: Create Chopstick App
1. Scaffold new Tauri app in `apps/chopstick`
2. Import shared UI components
3. Implement chopstick-specific features
4. Share database connection logic if needed

## Shared Component Architecture

### Component Structure
```typescript
// packages/ui/src/components/Button/Button.tsx
import React from 'react';
import { tokens } from '@bowl-mono/design-tokens';
import styles from './Button.module.scss';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  onClick?: () => void;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  children,
  onClick
}) => {
  return (
    <button 
      className={`${styles.button} ${styles[variant]} ${styles[size]}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
};
```

### Using Shared Components
```typescript
// apps/bowl/src/App.tsx
import { Button, TitleBar, StatusBar } from '@bowl-mono/ui';
import { theme } from '@bowl-mono/design-tokens';

function App() {
  return (
    <div style={{ color: theme.colors.primary }}>
      <TitleBar title="Bowl - Database Manager" />
      <Button onClick={() => console.log('clicked')}>
        Connect Database
      </Button>
      <StatusBar />
    </div>
  );
}
```

## Development Workflow

### Local Development
```bash
# Install dependencies for all packages
pnpm install

# Run both apps in development
pnpm dev

# Run specific app
pnpm bowl:dev
pnpm chopstick:dev

# Build all packages
pnpm build

# Build specific package
pnpm --filter @bowl-mono/ui build
```

### Adding New Shared Components
1. Create component in `packages/ui/src/components`
2. Export from `packages/ui/src/index.ts`
3. Build the UI package: `pnpm ui:build`
4. Import in apps as needed

## Benefits of This Architecture

1. **Code Reusability**: Share UI components, utilities, and configurations
2. **Consistent Design**: Single source of truth for design tokens
3. **Independent Development**: Apps can be developed and deployed independently
4. **Build Optimization**: Turborepo caches and optimizes builds
5. **Type Safety**: Shared TypeScript configurations ensure consistency
6. **Scalability**: Easy to add more apps or packages

## Next Steps

1. **Immediate Actions**:
   - Create monorepo structure
   - Setup build tools
   - Begin component extraction

2. **Short Term**:
   - Migrate bowl app
   - Create shared UI package
   - Setup CI/CD

3. **Long Term**:
   - Develop chopstick app
   - Add more shared packages as needed
   - Optimize build performance

## Chopstick App Ideas

Since both apps share UI but have different purposes:
- **Bowl**: Database management tool (current)
- **Chopstick**: Could be:
  - API testing tool
  - Data visualization tool
  - Schema design tool
  - Query builder interface
  - Database migration manager

The shared UI ensures consistent user experience across both tools.