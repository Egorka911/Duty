package io.github.egorka911.dutymotion.preview;

// The standalone preview has no network access or update channel.
final class Channel {
    static Channel attach(MainActivity activity) { return new Channel(); }
    void resume() {}
}
