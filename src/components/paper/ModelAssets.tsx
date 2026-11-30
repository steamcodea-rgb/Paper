import { modelAssets } from "./model-assets";

export default function ModelAssets() {
  return (
    <>
      <meta name="paper-model-image-gpt6" content={modelAssets.gpt6} />
      <meta name="paper-model-image-minimax" content={modelAssets.minimax} />
      <meta name="paper-model-image-stepfun" content={modelAssets.stepfun} />
    </>
  );
}
