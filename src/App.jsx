import HoloCard from "./components/HoloCard/HoloCard";
import "./App.css";

function App() {
  return (
    <main className="stage">
      <HoloCard
        image="/cards/tim-buds.png"
        backImage="/cards/card-back.png"
        showBackFirst
        alt="Tim Buds trading card"
        preset="stars"
        width={360}
        radius={16}
        frame={4}
        edgeSparkle={1}
        foilColor="#e8c25a"
        intensity={0.85}
        glare={0.4}
        tiltMax={14}
        hoverScale={1.05}
        gyro
        gyroStrength={0.3}
      />
    </main>
  );
}

export default App;
