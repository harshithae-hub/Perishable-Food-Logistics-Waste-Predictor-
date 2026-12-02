import { useState, useEffect } from "react";

function TemperatureMonitor() {

  const [temperature, setTemperature] = useState(5);
  const [humidity, setHumidity] = useState(70);

  const [data, setData] = useState([
    5, 7, 6, 8, 5
  ]);

  const [prediction, setPrediction] = useState(null);



  useEffect(() => {

    const interval = setInterval(() => {

      const newTemp = Math.floor(Math.random() * 18) + 3;
      const newHumidity = Math.floor(Math.random() * 30) + 60;


      setTemperature(newTemp);
      setHumidity(newHumidity);


      setData((old) => [
        ...old.slice(-4),
        newTemp
      ]);


    }, 3000);


    return () => clearInterval(interval);

  }, []);




  const getCondition = () => {

    if (temperature <= 8)
      return "Safe 🟢";

    else if (temperature <= 15)
      return "Warning 🟡";

    else
      return "Spoiled Risk 🔴";

  };





  const predictUsingSensor = async () => {

    const response = await fetch(
      "http://127.0.0.1:8000/predict",
      {
        method:"POST",
        headers:{
          "Content-Type":"application/json"
        },
        body:JSON.stringify({

          food_name:"Milk",
          temperature:temperature,
          humidity:humidity,
          transport_days:2

        })
      }
    );


    const result = await response.json();

    setPrediction(result);

  };





  return (

    <div className="result iot-card">


      <h2>
        🌡️ IoT Temperature Monitoring
      </h2>



      <div className="result-item">
        <b>Current Temperature:</b>
        <span>{temperature} °C</span>
      </div>



      <div className="result-item">
        <b>Current Humidity:</b>
        <span>{humidity} %</span>
      </div>



      <div className="result-item">
        <b>Storage Condition:</b>
        <span>{getCondition()}</span>
      </div>




      <h3>
        📊 Live Temperature Data
      </h3>



      <div className="graph">

        {
          data.map((temp,index)=>(

            <div className="bar-container" key={index}>

              <div className="value">
                {temp}°C
              </div>


              <div
                className="pretty-bar"
                style={{
                  height:`${temp*8}px`
                }}
              >
              </div>


              <small>
                T{index+1}
              </small>


            </div>

          ))
        }

      </div>



      <button onClick={predictUsingSensor}>
        🤖 Predict Using Sensor Data
      </button>



      {
        prediction &&

        <div className="result">

          <h3>
            📦 Sensor Prediction Result
          </h3>

          <p>
            Food: {prediction.food_name}
          </p>

          <p>
            Shelf Life: {prediction.remaining_shelf_life}
          </p>

          <p>
            Status: {prediction.status}
          </p>

        </div>

      }



      <p>
        🔄 Sensor updates automatically every 3 seconds
      </p>


    </div>

  );

}


export default TemperatureMonitor;