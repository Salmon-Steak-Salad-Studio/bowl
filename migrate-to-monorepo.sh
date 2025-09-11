#!/bin/bash

# Monorepo Migration Script for Bowl Project
# This script helps migrate the current project to a monorepo structure

set -e

echo "🚀 Starting monorepo migration..."

# Create monorepo structure
echo "📁 Creating monorepo directory structure..."

# Create main directories
mkdir -p apps/bowl
mkdir -p apps/chopstick
mkdir -p packages/ui/src/{components,hooks,styles}
mkdir -p packages/design-tokens/src
mkdir -p packages/utils/src
mkdir -p packages/tsconfig

# Move existing code to apps/bowl
echo "📦 Moving existing code to apps/bowl..."

# Files and directories to move to apps/bowl
TO_MOVE=(
  "src"
  "src-tauri"
  "public"
  "index.html"
  "vite.config.ts"
  "tsconfig.json"
  "tsconfig.node.json"
)

# Move each item if it exists
for item in "${TO_MOVE[@]}"; do
  if [ -e "$item" ]; then
    cp -r "$item" "apps/bowl/"
    echo "  ✓ Moved $item"
  fi
done

# Create root configuration files
echo "📝 Creating root configuration files..."

# Create pnpm-workspace.yaml
cat > pnpm-workspace.yaml << 'EOF'
packages:
  - 'apps/*'
  - 'packages/*'
EOF
echo "  ✓ Created pnpm-workspace.yaml"

# Create root package.json
cat > package.json << 'EOF'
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
    "ui:build": "turbo run build --filter=@bowl-mono/ui",
    "ui:dev": "turbo run dev --filter=@bowl-mono/ui"
  },
  "devDependencies": {
    "turbo": "latest",
    "prettier": "^3.0.0",
    "eslint": "^8.57.0",
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0"
  },
  "engines": {
    "node": ">=18.0.0",
    "pnpm": ">=8.0.0"
  }
}
EOF
echo "  ✓ Created root package.json"

# Create turbo.json
cat > turbo.json << 'EOF'
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", "build/**"]
    },
    "tauri:build": {
      "dependsOn": ["build"],
      "outputs": ["src-tauri/target/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "tauri:dev": {
      "cache": false,
      "persistent": true,
      "dependsOn": ["^build"]
    },
    "lint": {
      "outputs": []
    },
    "test": {
      "outputs": ["coverage/**"],
      "dependsOn": ["^build"]
    },
    "type-check": {
      "outputs": []
    }
  }
}
EOF
echo "  ✓ Created turbo.json"

# Update apps/bowl/package.json
echo "📝 Updating apps/bowl/package.json..."
cat > apps/bowl/package.json << 'EOF'
{
  "name": "@apps/bowl",
  "private": true,
  "version": "0.2.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "@bowl-mono/ui": "workspace:*",
    "@bowl-mono/design-tokens": "workspace:*",
    "@bowl-mono/utils": "workspace:*",
    "@tauri-apps/api": "^2",
    "@tauri-apps/plugin-opener": "^2",
    "@tauri-apps/plugin-os": "^2",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-icons": "^5.2.1",
    "ag-grid-react": "^32.2.1",
    "ag-grid-community": "^32.2.1"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2",
    "@types/react": "^18.2.15",
    "@types/react-dom": "^18.2.7",
    "@vitejs/plugin-react": "^4.2.1",
    "sass": "^1.77.6",
    "typescript": "^5.5.4",
    "vite": "^5.3.1"
  }
}
EOF

# Create packages/ui/package.json
echo "📝 Creating shared UI package..."
cat > packages/ui/package.json << 'EOF'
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
    "./styles": "./src/styles/index.scss"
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
    "@types/react-dom": "^18.2.0",
    "tsup": "^8.0.0",
    "typescript": "^5.0.0",
    "sass": "^1.77.6"
  },
  "peerDependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}
EOF

# Create packages/ui/tsup.config.ts
cat > packages/ui/tsup.config.ts << 'EOF'
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  external: ['react', 'react-dom'],
});
EOF

# Create packages/ui/tsconfig.json
cat > packages/ui/tsconfig.json << 'EOF'
{
  "extends": "@bowl-mono/tsconfig/react.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
EOF

# Create packages/design-tokens/package.json
echo "📝 Creating design tokens package..."
cat > packages/design-tokens/package.json << 'EOF'
{
  "name": "@bowl-mono/design-tokens",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "type-check": "tsc --noEmit"
  },
  "devDependencies": {
    "tsup": "^8.0.0",
    "typescript": "^5.0.0"
  }
}
EOF

# Create packages/utils/package.json
echo "📝 Creating utils package..."
cat > packages/utils/package.json << 'EOF'
{
  "name": "@bowl-mono/utils",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "test": "vitest",
    "type-check": "tsc --noEmit"
  },
  "devDependencies": {
    "tsup": "^8.0.0",
    "typescript": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
EOF

# Create shared TypeScript configs
echo "📝 Creating shared TypeScript configurations..."

cat > packages/tsconfig/package.json << 'EOF'
{
  "name": "@bowl-mono/tsconfig",
  "version": "0.0.1",
  "private": true,
  "files": [
    "base.json",
    "react.json"
  ]
}
EOF

cat > packages/tsconfig/base.json << 'EOF'
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true
  }
}
EOF

cat > packages/tsconfig/react.json << 'EOF'
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "./base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "lib": ["ES2020", "DOM", "DOM.Iterable"]
  }
}
EOF

# Create initial shared components structure
echo "📝 Creating initial shared component structure..."

# Create index files
cat > packages/ui/src/index.ts << 'EOF'
// Export all components
export * from './components';

// Export hooks
export * from './hooks';

// Export types
export * from './types';
EOF

cat > packages/ui/src/components/index.ts << 'EOF'
// Components will be migrated here
// export { Button } from './Button';
// export { StatusBar } from './StatusBar';
// export { TitleBar } from './TitleBar';
EOF

cat > packages/ui/src/hooks/index.ts << 'EOF'
// Hooks will be migrated here
// export { useTheme } from './useTheme';
// export { useStatus } from './useStatus';
EOF

cat > packages/ui/src/types/index.ts << 'EOF'
// Shared types will be defined here
export interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  text: string;
}
EOF

# Create README for migration status
cat > MIGRATION_STATUS.md << 'EOF'
# Monorepo Migration Status

## ✅ Completed
- [x] Created monorepo directory structure
- [x] Configured pnpm workspaces
- [x] Setup Turborepo
- [x] Created package scaffolding
- [x] Moved bowl app to apps/bowl

## 🚧 In Progress
- [ ] Extract shared components to @bowl-mono/ui
- [ ] Extract design tokens to @bowl-mono/design-tokens
- [ ] Update import paths in bowl app

## 📋 TODO
- [ ] Create chopstick app scaffold
- [ ] Setup CI/CD workflows
- [ ] Add tests for shared packages
- [ ] Document component usage

## Components to Extract
- [ ] Button
- [ ] StatusBar
- [ ] TitleBar
- [ ] CommandMenu
- [ ] ThemeSwitcher
- [ ] Tabs
- [ ] Database layouts
- [ ] Sidebar

## Notes
- Remember to update all import paths
- Test each component after extraction
- Maintain backward compatibility during migration
EOF

echo "✅ Monorepo structure created successfully!"
echo ""
echo "Next steps:"
echo "1. Run: pnpm install"
echo "2. Install Turborepo: pnpm add -D turbo"
echo "3. Start extracting components to packages/ui"
echo "4. Update imports in apps/bowl"
echo "5. Create the chopstick app"
echo ""
echo "To start development:"
echo "  pnpm dev          # Run all apps"
echo "  pnpm bowl:dev     # Run bowl app only"
echo ""
echo "Check MIGRATION_STATUS.md for detailed progress"