import worker from "../../worker/index";

type PagesContext = {
  request: Request;
  env: Record<string, unknown>;
};

export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  return worker.fetch(request, env as Parameters<typeof worker.fetch>[1]);
}
