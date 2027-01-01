import { getAllSettings, getApiPath } from './settings.js';

export function signin(data) {
  return new Promise(function (resolve, reject) {
    $.ajax({
      url: apiPath + 'api/login',
      type: 'POST',
      data: JSON.stringify(data),
      contentType: 'application/json',
      headers: {
        Accept: 'application/json',
      },
    })
      .done(function (data) {
        // console.log('SIGN IN response ---> NEWW ', data);
        let status = parseInt(data.user.status);
        if (data.hasOwnProperty('errors')) {
          reject({ message: data.errors[0], type: 'error' });
        } else {
          let assessment_form =
            JSON.parse(localStorage.getItem('assessment_form')) || {};
            // console.log("assessment_form",assessment_form);
          assessment_form.dob = data.user.dob;
          assessment_form.state = data.user.state;
          localStorage.setItem(
            'assessment_form',
            JSON.stringify(assessment_form)
          );
          // Store user info separately
          const user_rel = {
            id: data.user.id,
            name: data.user.first_name + ' ' + data.user.last_name,
            email: data.user.email,
            phone: data.user.phone,
          };
          localStorage.setItem('user_rel', JSON.stringify(user_rel));
          localStorage.setItem('user_id', data.user.id);
          localStorage.setItem('token', data.token);
          localStorage.setItem(
            'user_name',
            data.user.first_name + ' ' + data.user.last_name
          );
          resolve({
            message: 'Logged in Successfully.',
            type: 'success',
            session_data: data.session_data,
            user: data.user,
            token: data.token,
          });
        }
      })
      .fail(function (jqXHR) {
        // console.log('jqXHR::', jqXHR.responseJSON);
        reject({ message: jqXHR.responseJSON.message, type: 'error' });
      });
  });
}

export function setLoginSession(data) {
  return new Promise(function (resolve, reject) {
    $.post(basePath + 'set-local-session', data).done(function (data) {
      // console.log('SET LOCAL SESSION response ---> NEWW', data);
      if (data == 1) {
        localStorage.setItem('sessionSet', '1');
        resolve('session set');
      } else if (data == 2) {
        reject('incomplete data');
      } else {
        reject('invalid request');
      }
    });
  });
}

// export function register(data) {
//     if(localStorage.getItem('affiliate')){
//         data['affiliate'] = localStorage.getItem('affiliate')

//     }

//     return new Promise(function (resolve, reject) {
//         $.post(apiPath + "aw/ai-register", data)
//             .done(function (data) {
//                 console.log('Register response ---> NEWW', data);
//                 let status = parseInt(data.status);
//                 if(data.hasOwnProperty('errors')){
//                     reject({message: data.errors[0], type:'error'});
//                 } else {
//                     if (status == 1) {
//                         reject({message: 'Please Enter Valid Email!', type: 'error'});
//                     } else if (status == 2) {
//                         reject({message: '*Required field(s) missing', type: 'error'});
//                     } else if (status == 3) {
//                         reject({message: 'Password do not match!', type: 'error'});
//                     } else if (status == 4) {
//                         let s = setLoginSession({id: data.user.id, email: data.user.email, register_session: 1, access_token: data.token});
//                         localStorage.setItem('token', data.token);
//                         resolve({message: 'Registered Successfully.', type: 'success', user: data.user, token: data.access_token});
//                     } else if (status == 5) {
//                         reject({message: 'User Already Exists!', type: 'error'});
//                     } else if(status == 6){
//                         resolve({message: 'Registered Successfully.', type: 'otp', user: data.user, token: data.access_token});
//                     }
//                 }
//             });
//     });
// }
export function register(data) {
  // console.log('Registering user with data:', data);
  return new Promise(function (resolve, reject) {
    $.ajax({
      url: apiPath + 'api/signup',
      type: 'POST',
      data: JSON.stringify(data),
      contentType: 'application/json',
      headers: {
        Accept: 'application/json',
      },
    })
      .done(function (data) {
        // console.log('Register response ---> NEWW', data);
        // let status = parseInt(data.status);
        // let s = setLoginSession({id: data.user.id, email: data.user.email, register_session: 1, access_token: data.token});
        localStorage.setItem('token', data.token);
        localStorage.setItem(
          'user_name',
          data.user.first_name + ' ' + data.user.last_name
        );
        // Store user info separately
        const user_rel = {
          id: data.user.id,
          name: data.user.first_name + (data.user.last_name ? ' ' + data.user.last_name : ''),
          email: data.user.email,
          phone: data.user.phone
        };
        localStorage.setItem('user_rel', JSON.stringify(user_rel));
        resolve({
          message: 'Registered Successfully.',
          type: 'success',
          user: data.user,
          token: data.token,
        });
      })
      .fail(function (jqXHR) {
        // console.log('jqXHR::', jqXHR.responseJSON);
        reject({ message: jqXHR.responseJSON.message, type: 'error' });
      });
  });
}

// export function sendOTP(data) {
//   return new Promise(function (resolve, reject) {
//     $.ajax({
//       url: apiPath + 'api/send-otp',
//       headers: {
//         Authorization: 'Bearer ' + localStorage.getItem('token'),
//       },
//       type: 'POST',
//       data: data,
//       success: function (response) {
//         let status = parseInt(response.status);
//         if (status == 200) {
//           resolve(response);
//         }
//       },
//       error: function (err) {
//         console.log('Error: ', err);
//       },
//     });
//   });
// }

export function sendOTP(data) {
  return new Promise(function (resolve, reject) {
    $.ajax({
      url: apiPath + 'api/resend-otp',
      type: 'POST',
      data: JSON.stringify(data),
      contentType: 'application/json',
      headers: {
        Accept: 'application/json',
      },
      success: function (response) {
        resolve(response);
      },
      error: function (jqXHR) {
        console.log('Send OTP Error:', jqXHR.responseJSON);
        reject(jqXHR.responseJSON);
      },
    });
  });
}

export function verifyOTP(data) {
  return new Promise(function (resolve, reject) {
    $.ajax({
      url: apiPath + 'api/match-otp',
      headers: {
        Authorization: 'Bearer ' + localStorage.getItem('token'),
      },
      type: 'POST',
      data: data,
      success: function (response) {
        let status = parseInt(response.status);
        if (status == 1) {
          let s = setLoginSession({
            id: response.user.id,
            email: response.user.email,
            register_session: 1,
            access_token: response.token,
          }).then(function (resp) {
            localStorage.setItem('token', response.token);
            localStorage.setItem('user_id', response.user.id);
            localStorage.setItem('sessionSet', '1');
            $('#verify_OTP').css('display', 'block'),
              $('#verify-otp-processingBtn').css('display', 'none');
            resolve({
              message: 'Registered Successfully.',
              type: 'success',
              user: response.user,
              token: response.access_token,
            });
          });
        } else {
          $('#verify_OTP').css('display', 'block'),
            $('#verify-otp-processingBtn').css('display', 'none');
          console.log('hereeeee in log error');
          reject(response.message);
        }
      },
      error: function (err) {
        console.log('Error: ', err);
      },
    });
  });
}
