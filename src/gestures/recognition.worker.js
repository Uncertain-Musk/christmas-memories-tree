// Classic worker: the MediaPipe WASM loader uses importScripts.
let recognizer;
self.onmessage = async ({ data }) => {
  try {
    if (data.bundle) {
      const { GestureRecognizer } = await import(data.bundle);
      recognizer = await GestureRecognizer.createFromOptions(
        data.fileset,
        data.options,
      );
      self.postMessage({ ready: true });
    } else {
      const { landmarks, worldLandmarks, gestures } =
        recognizer.recognizeForVideo(data.frame, data.time);
      self.postMessage({ landmarks, worldLandmarks, gestures });
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  } finally {
    data.frame?.close();
  }
};
