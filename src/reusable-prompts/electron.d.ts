declare module "electron" {
  export const app: {
    getPath(name: "userData"): string
  }
}
