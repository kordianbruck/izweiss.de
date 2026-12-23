{
  description = "izweiss.de development shell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];
      forAllSystems = nixpkgs.lib.genAttrs systems;
    in {
      devShells = forAllSystems (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in {
          default = pkgs.mkShell {
            packages = [
              pkgs.hugo
              pkgs.curl
              pkgs.rsync
              pkgs.jq
              pkgs.nodejs_22
              pkgs.pnpm
              pkgs.playwright-driver.browsers
            ];
            shellHook = ''
              export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$(find -L ${pkgs.playwright-driver.browsers} -path '*/chromium*' -type f \( -name chrome -o -name chrome-headless-shell \) | head -n 1)"
            '';
          };
        });
    };
}
